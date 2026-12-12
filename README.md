<p align="center">
  <img src="docs/assets/logo.png" alt="Logo de Entre Hojas" width="96" />
</p>

<h1 align="center">Entre Hojas</h1>

<p align="center">
  Tienda online y panel de gestión para un vivero de plantas de interior de San Luis y Villa Mercedes.
</p>

<p align="center">
  <a href="https://github.com/FabianDev033/Entre-Hojas/actions/workflows/ci.yml"><img src="https://github.com/FabianDev033/Entre-Hojas/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/MySQL-8-4479a1?logo=mysql&logoColor=white" alt="MySQL 8" />
  <img src="https://img.shields.io/badge/Drizzle-ORM-c5f74f?logo=drizzle&logoColor=black" alt="Drizzle ORM" />
  <img src="https://img.shields.io/badge/pnpm-11.11.0-f69220?logo=pnpm&logoColor=white" alt="pnpm 11.11.0" />
</p>

<p align="center">
  <img src="docs/assets/tienda-inicio-desk.png" alt="Inicio de la tienda en escritorio con la oferta destacada, las categorías y el catálogo" width="900" />
</p>

El cliente arma su pedido desde el celular y **paga cuando lo recibe**: la tienda no cobra online ni hace envíos por correo. El dueño del vivero maneja todo desde un panel que se instala como app en su celular: le avisa al instante cuando entra una orden o cuando una planta se está quedando sin stock.

> Todas las capturas y los GIF usan los datos inventados de `pnpm db:seed`. Ningún cliente real aparece en este repositorio.

## Contenido

- [Demos](#demos)
- [Funcionalidades](#funcionalidades)
- [Capturas](#capturas)
- [Stack](#stack)
- [Arquitectura](#arquitectura)
- [Correrlo en local](#correrlo-en-local)
- [Scripts](#scripts)
- [Deploy](#deploy)
- [Documentación](#documentación)

## Demos

<table>
  <tr>
    <th>Comprar desde el celu con una oferta 3 x $</th>
    <th>Panel en el celu del dueño</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/demo-tienda.gif" alt="Demo de la tienda: se abre la Monstera en oferta, se eligen 3 unidades, se agregan al carrito y se ve el precio del pack" width="300" /></td>
    <td align="center"><img src="docs/assets/demo-panel-celu.gif" alt="Demo del panel en el celular: ganancias del mes, órdenes en proceso y filtro de stock bajo" width="300" /></td>
  </tr>
</table>

**Órdenes en vivo.** Una compra nueva aparece sola en el tablero (con aviso), se abre para ver la entrega y se arrastra a "Listo para envío".

<p align="center">
  <img src="docs/assets/demo-ordenes-en-vivo.gif" alt="Demo del tablero de órdenes: entra una orden nueva en vivo y se arrastra a la columna Listo para envío" width="800" />
</p>

## Funcionalidades

### Tienda

- **Catálogo por familias** con imagen propia de cada familia, búsqueda y etiquetas (nuevo, volvió, últimos, edición limitada…).
- **Ficha de cada planta** con galería, cuidados, luz, tamaño y si es apta para mascotas.
- **Ofertas por cantidad** del tipo "3 x $25.000": la destacada ocupa el inicio y el botón "Elegir 3 unidades" arma el pack. El precio lo calcula el servidor en el checkout.
- **Carrito y checkout** con dirección en el mapa (Google Maps). El cliente elige cómo va a pagar al recibir: efectivo, transferencia o Mercado Pago.
- **Seguimiento del pedido** con un link privado (código aleatorio, no expone datos de otras órdenes).
- **Responsive de verdad**: diseño propio para celular, tablet y escritorio, probado en celus angostos (360 px) y con letra agrandada. Esqueletos de carga y transiciones suaves que respetan "reducir movimiento".

### Panel de administración

- **Instalable como app (PWA)** en el celular del dueño, con navegación inferior pensada para una mano.
- **Órdenes en vivo** por Server-Sent Events: tablero por columnas en escritorio y lista por estado en el celu. Flujo `pendiente → listo → enviado → confirmado`, con cancelación que devuelve el stock.
- **Notificaciones push** al celular cuando entra una orden nueva o una planta cruza su umbral de stock bajo.
- **Productos**: alta y edición con fotos (comprimidas en el navegador), miniatura para la tarjeta, visible u oculto en la tienda, habilitado o sin stock, y carga rápida de stock.
- **Stock bajo**: umbral por planta y filtro "Stock bajo" en la lista.
- **Ofertas**: una por planta, con cupo de packs y fecha de fin opcionales, y una destacada para el inicio.
- **Familias** con su imagen para las categorías de la tienda.
- **Compras a proveedores** que suman stock; editarlas o anularlas ajusta el inventario.
- **Dashboard** con ventas, compras, ganancia y órdenes del mes contra el mes anterior.

## Capturas

<table>
  <tr>
    <td><img src="docs/assets/admin-dashboard-desk.png" alt="Dashboard del panel en escritorio" /></td>
    <td><img src="docs/assets/admin-ordenes-desk.png" alt="Tablero de órdenes por estado en escritorio" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Dashboard</sub></td>
    <td align="center"><sub>Tablero de órdenes</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/admin-productos-desk.png" alt="Lista de productos con marcas de stock bajo y ofertas" /></td>
    <td><img src="docs/assets/tienda-ficha-desk.png" alt="Ficha de la Monstera Deliciosa con la oferta por cantidad" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Productos con stock bajo y ofertas</sub></td>
    <td align="center"><sub>Ficha de planta con oferta</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/tienda-inicio-celu.png" alt="Inicio de la tienda en el celular" width="220" />
  <img src="docs/assets/admin-dashboard-celu.png" alt="Dashboard del panel en el celular" width="220" />
  <img src="docs/assets/admin-ordenes-celu.png" alt="Órdenes por estado en el celular" width="220" />
  <img src="docs/assets/admin-productos-celu.png" alt="Productos en el celular" width="220" />
</p>

## Stack

| Parte | Tecnologías |
| --- | --- |
| Cliente (`client/`) | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, Recharts, dnd-kit, react-toastify |
| API (`api/`) | Node.js 22, Express 5, TypeScript, Drizzle ORM + drizzle-kit, mysql2, web-push, aws4fetch (R2) |
| Datos | MySQL 8 (local con Docker Compose, producción en Railway) |
| Imágenes | Carpeta local en desarrollo, Cloudflare R2 en producción (Cloudflare Images como alternativa) |
| Calidad | ESLint, `tsc --noEmit`, tests con `node:test` (unitarios con fakes en memoria e integración contra MySQL), GitHub Actions |

## Arquitectura

La API está organizada en **módulos hexagonales** (puertos y adaptadores). Cada módulo vive en `api/src/modules/<módulo>/` y separa:

```text
api/src/
├── modules/
│   ├── orders/          # checkout, estados, seguimiento, eventos en vivo
│   ├── catalog/         # plantas, stock, ofertas, familias, imágenes
│   ├── purchases/       # compras a proveedores
│   ├── statistics/      # dashboard (consultas de solo lectura)
│   ├── notifications/   # push al celular del panel
│   └── auth/            # login y sesión por cookie firmada
│       ├── domain/          # reglas puras: sin Express ni base de datos
│       ├── application/     # casos de uso y puertos (interfaces)
│       ├── infrastructure/  # adaptadores: MySQL con Drizzle, R2, web-push…
│       └── http/            # validación del request y rutas de Express
├── shared/              # Money (centavos), DomainError, UnitOfWork, manejo de errores
├── main/container.ts    # arma las dependencias a mano (inyección sin framework)
└── db/                  # schema.ts (fuente de verdad), migrate.ts, seed.ts
```

- Las reglas del negocio (precio con oferta, flujo de estados, stock bajo) se prueban en `api/tests/unit` sin base de datos.
- Las escrituras que tocan varias tablas (checkout, compras, cancelaciones) corren en una transacción con `UnitOfWork`.
- Los módulos se comunican por eventos de dominio: `order.placed` alimenta el tablero en vivo (SSE) y las notificaciones push.

Más detalle en [docs/arquitectura.md](docs/arquitectura.md).

## Correrlo en local

**Requisitos:** Node.js 22, Docker y **pnpm 11.11.0**.

> [!IMPORTANT]
> Los lockfiles están en el formato de pnpm 11: pnpm 10 los marca como rotos y npm se niega a instalar por `devEngines`. Instalá pnpm **fuera** de la carpeta del repo:
>
> ```sh
> cd / && npm install -g pnpm@11.11.0
> ```

```sh
git clone https://github.com/FabianDev033/Entre-Hojas.git
cd Entre-Hojas

# Dependencias: raíz, API y cliente tienen su propio lockfile
pnpm install
pnpm --dir api install
pnpm --dir client install

# Variables de entorno
cp api/.env.example api/.env        # completá JWT_SECRET y SEED_ADMIN_PASSWORD
cp client/.env.example client/.env  # VITE_API_URL vacío usa el proxy de Vite

# Base de datos
docker compose up -d                # MySQL 8 en el puerto 3306
pnpm --dir api db:migrate           # aplica las migraciones pendientes
pnpm --dir api db:seed              # 15 plantas, órdenes y una compra de prueba + usuario admin

# API (3000) y cliente (5173) juntos
pnpm dev
```

Abrí la tienda en <http://localhost:5173> y el panel en <http://localhost:5173/admin> (usuario `admin` y la `SEED_ADMIN_PASSWORD` que pusiste).

Para probar desde el celu en la misma red, las notificaciones push o el import masivo de plantas, seguí la [guía de desarrollo](docs/desarrollo.md).

## Scripts

| Dónde | Comando | Qué hace |
| --- | --- | --- |
| raíz | `pnpm dev` | API y cliente en paralelo |
| raíz | `pnpm lint` / `pnpm typecheck` / `pnpm test` | Chequeos de todo el repo |
| `api/` | `pnpm db:generate` | Crea una migración a partir de los cambios en `src/db/schema.ts` |
| `api/` | `pnpm db:migrate` / `pnpm db:seed` | Aplica migraciones / carga datos de prueba |
| `api/` | `pnpm import-plants -- <csv> [--dry-run]` | Alta masiva de plantas desde un CSV ([cómo](api/import/README.md)) |
| `api/` | `pnpm create-user` | Crea un usuario del panel |
| `api/` | `pnpm push:keys` | Genera las claves VAPID para las notificaciones push |
| raíz | `node docs/demo/capturar.cjs` | Renueva las capturas y los GIF de este README ([cómo](docs/capturas.md)) |

La CI corre en cada PR: lint, typecheck y tests unitarios de la API, tests de integración contra un MySQL de servicio, y lint + build del cliente. `main` está protegida y solo acepta PRs con los checks en verde.

## Deploy

```text
 Navegador ──► Vercel (client/dist) ──/api/*──► Railway (API en Docker) ──► Railway MySQL
                                                       │
                                                       └──► Cloudflare R2 (fotos)
```

- **Cliente en Vercel**: `client/vercel.json` instala pnpm 11, compila y reenvía `/api/*` a Railway. Así el navegador ve un solo origen y la cookie de sesión funciona en Safari y Chrome de Android (`SESSION_COOKIE_SAMESITE=lax`).
- **API en Railway** con `api/Dockerfile`: aplica las migraciones pendientes al arrancar y levanta el servidor.
- **MySQL en Railway**, en el mismo proyecto que la API.
- **Fotos en Cloudflare R2** (`IMAGE_STORAGE=r2`). El disco del contenedor se pierde en cada deploy, así que en producción nunca se usa `local`.

Variables, pasos y checklist en [docs/despliegue.md](docs/despliegue.md).

## Documentación

| Guía | Contenido |
| --- | --- |
| [Desarrollo local](docs/desarrollo.md) | Instalación, variables, base de datos, tests, celu en la red local, push |
| [Arquitectura](docs/arquitectura.md) | Módulos, capas, eventos, cómo sumar un caso de uso |
| [Reglas de negocio](docs/reglas-de-negocio.md) | Estados de órdenes, stock, ofertas, visibilidad, compras, estadísticas |
| [Despliegue](docs/despliegue.md) | Vercel, Railway, R2 y variables de producción |
| [Capturas y GIF](docs/capturas.md) | Cómo regenerar las imágenes de este README |
| [Importar plantas](api/import/README.md) | Carga masiva del catálogo desde un CSV |

## Equipo

Desarrollado por **Fabián Barzola** y **Marcos Coloma** para el vivero Entre Hojas.
