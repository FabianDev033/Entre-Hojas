# Arquitectura

[Índice de documentación](README.md)

```text
client/  React + Vite: tienda pública (/) y panel (/admin, instalable como PWA)
api/     Express 5 + Drizzle: módulos hexagonales sobre MySQL
docs/    Guías, capturas y el script que las genera
```

## Cliente

- `src/router/` define las rutas: la tienda usa `MainLayout` y el panel `AdminLayout` (con login aparte en `/admin/login`).
- En el panel, debajo de `lg` se renderiza una vista `Mobile*` propia (hook `useIsDesktop()`); las vistas de escritorio no se tocan.
- El panel es una PWA: `public/admin.webmanifest` y `public/admin-sw.js` (service worker que recibe los push).
- Las órdenes en vivo llegan por `EventSource` a `/api/ordenes/eventos`.
- El tema claro u oscuro del panel cambia variables de `src/index.css` bajo `[data-theme=dark]` en `<html>`; la elección queda en `localStorage`.
- Las fotos se comprimen en el navegador antes de subirlas. Nunca se sube el archivo original, porque puede traer la ubicación donde se sacó.
- Estilos con Tailwind 4 y tokens en `src/index.css`, sobre una grilla de 4 px (sin pasos `.5`).

## API: módulos hexagonales

Cada módulo de `api/src/modules/` tiene cuatro capas. Las dependencias apuntan siempre hacia adentro: `http` e `infrastructure` conocen a `application`, y `application` solo conoce a `domain`.

| Capa | Contiene | No puede |
| --- | --- | --- |
| `domain/` | Reglas puras: precio con oferta, flujo de estados, stock bajo, totales de compras. | Importar Express, Drizzle ni nada de I/O. |
| `application/` | Casos de uso (`PlaceOrder`, `ChangeOrderStatus`, `RegisterPurchase`…) y los **puertos** que necesitan (interfaces de repositorios, storage, notificaciones). | Saber qué base o proveedor hay atrás. |
| `infrastructure/` | **Adaptadores** de esos puertos: MySQL con Drizzle, R2, Cloudflare Images, carpeta local, web-push. | Tener reglas de negocio. |
| `http/` | Validación del request (la frontera del sistema) y el router: una fábrica (`createOrdersRouter(...)`) que recibe sus casos de uso. | Hablar con la base ni importar el container. |

| Módulo | Qué resuelve |
| --- | --- |
| `orders` | Checkout, cambios de estado, seguimiento público, historial y eventos en vivo |
| `catalog` | Plantas, stock, visibilidad, ofertas por cantidad, combos, familias e imágenes |
| `purchases` | Compras a proveedores y su efecto en el stock |
| `statistics` | Dashboard: consultas de solo lectura, calculadas en vivo en hora de Argentina |
| `notifications` | Suscripciones push y avisos de orden nueva y stock bajo |
| `auth` | Login con límite de intentos por usuario, contraseña con scrypt y sesiones en MySQL: la cookie lleva un token aleatorio de 8 horas y la base guarda su hash. Salir cierra esa sesión; cambiar la contraseña las cierra todas |

### Piezas compartidas

- `src/shared/domain/money.ts`: `Money` en centavos. Nunca se suman precios con `number`.
- `src/shared/domain/domain-error.ts`: errores de negocio que el `error-handler` traduce a 4xx.
- `src/shared/application/unit-of-work.ts`: puerto para operaciones atómicas. El caso de uso decide qué va junto; el adaptador MySQL lo corre en una transacción y le pasa repositorios que comparten esa transacción.
- `src/shared/http/`: errores HTTP, `asyncHandler`, `same-origin-writes.ts` (las escrituras solo se aceptan desde `CLIENT_ORIGIN`) y `rate-limit.ts` (límite del checkout y del login por IP del visitante, que resuelve `client-ip.ts`).
- `src/main/container.ts`: arma todas las dependencias a mano. Es el único lugar que elige adaptadores (por ejemplo, `IMAGE_STORAGE=local|r2`).
- `src/app.ts`: `createApp(container)` monta los routers. `server.ts` le pasa el container real; los tests de HTTP, stubs (`tests/helpers/stub-app.ts`).

### Lecturas

Los listados y vistas (catálogo, lista de órdenes, dashboard) usan *read models*: consultas SQL armadas para la pantalla, sin pasar por el dominio. El dominio se usa para escribir.

### Eventos

```text
PlaceOrder / ChangeOrderStatus
   └─ después del commit publica el evento en el bus en memoria
        ├─ SSE /api/ordenes/eventos  → tablero del panel
        └─ notifications             → push de orden nueva y de stock bajo
```

El bus es en proceso (`shared/infrastructure/events`): alcanza con una sola instancia de la API. Si algún día hay varias, hay que cambiar ese adaptador por uno compartido.

## Sumar un caso de uso

1. Regla nueva en `domain/` con su test en `api/tests/unit`.
2. Caso de uso en `application/`, recibiendo puertos (si necesita varias tablas a la vez, un `UnitOfWork`).
3. Adaptador en `infrastructure/` si hace falta un puerto nuevo.
4. Validación y ruta en `http/`.
5. Conectarlo en `main/container.ts` y pasarlo al router desde `app.ts`.
6. Test de integración si cambia un endpoint.
