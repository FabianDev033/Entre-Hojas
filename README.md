<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-oscuro.webp" />
    <img src="docs/assets/banner.webp" alt="Entre Hojas: plantas de interior en San Luis y Villa Mercedes. Tienda online, panel de gestión y pago al recibir." width="100%" />
  </picture>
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
  <img src="docs/assets/portada-tienda.webp" alt="La tienda en una notebook y la ficha de la Monstera Deliciosa en un celular" width="900" />
</p>

El cliente arma su pedido desde el celular y **paga cuando lo recibe**: no hay cobro online ni envíos por correo. El vivero recibe la orden al instante en un panel que se instala como app en el celular, coordina la entrega por WhatsApp y lleva el stock, las ofertas, los combos y las compras desde el mismo lugar.

> Todas las capturas y los GIF usan datos inventados (clientes, órdenes y compras de prueba). Ningún cliente real aparece en este repositorio.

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

<p align="center">
  <a href="docs/assets/demos/resumen.mp4"><img src="docs/assets/demos/resumen-poster.webp" alt="Video de 34 segundos con un recorrido por la tienda y el panel" width="820" /></a>
  <br />
  <sub>Recorrido de 34 segundos por la tienda y el panel. Tocá la imagen para verlo.</sub>
</p>

<table>
  <tr>
    <th width="50%">Comprar desde el celu</th>
    <th width="50%">El panel en el celu del vivero</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/demos/tienda-celu.gif" alt="Compra en el celular: oferta 2 x $32.000, carrito, datos de contacto y pedido recibido" width="300" /></td>
    <td align="center"><img src="docs/assets/demos/admin-celu.gif" alt="Panel en el celular: dashboard, una orden nueva que entra en vivo y carga rápida de stock" width="300" /></td>
  </tr>
  <tr>
    <td>Oferta por cantidad, carrito, checkout con WhatsApp y la página del pedido.</td>
    <td>Dashboard, una orden que entra en vivo con su aviso y stock sumado en dos toques.</td>
  </tr>
</table>

**En la compu.** El panel recibe una orden en vivo, se arrastra a "Listo para envío", se suma stock a dos plantas de una vez y se pasa al tema oscuro.

<p align="center">
  <img src="docs/assets/demos/admin-compu.gif" alt="Panel en escritorio: historial del dashboard, orden nueva en vivo arrastrada de columna, stock en grupo y tema oscuro" width="820" />
</p>

<details>
<summary><b>La compra completa en escritorio</b></summary>
<br />
<p align="center">
  <img src="docs/assets/demos/tienda-compu.gif" alt="Compra en escritorio: inicio, ficha con oferta, carrito y checkout" width="820" />
</p>
</details>

## Funcionalidades

### Tienda

- **Catálogo por familias** con imagen propia de cada familia, búsqueda y etiquetas (nuevo, volvió, últimos, edición limitada…).
- **Ofertas por cantidad** del tipo "2 x $32.000" y **combos** de plantas a precio fijo, con su ficha y un carrusel en el inicio. La etiqueta de oferta se pone sola cuando una planta tiene descuento, oferta o está en un combo.
- **Ficha de cada planta** con galería a pantalla completa con zoom, cuidados, luz, tamaño, si es apta para mascotas y los combos en los que está.
- **Checkout simple**: nombre, WhatsApp (obligatorio), dirección escrita a mano o con un pin en el mapa para barrios sin calles, y cómo va a pagar al recibir (efectivo, transferencia o Mercado Pago). Los errores se marcan en cada campo.
- **Página del pedido** con un link privado: lo que pidió, el total y el aviso de que le escriben por WhatsApp.
- **Responsive de verdad**: diseño propio para celular, tablet y escritorio, probado en celus angostos, con letra agrandada y en Safari de iPhone. Esqueletos de carga y transiciones suaves que respetan "reducir movimiento".

### Panel de administración

- **Instalable como app (PWA)** en el celular, con navegación inferior pensada para una mano y **tema claro u oscuro**.
- **Órdenes en vivo** por Server-Sent Events: columnas por estado en escritorio y pestañas en el celu, filtro por ciudad, punto en las órdenes que todavía no se abrieron y arrastrar para cambiar de estado. Flujo `pendiente → listo → enviado → confirmado`; cancelar devuelve el stock.
- **Mensaje de WhatsApp listo** para cada estado de la orden, con botón para abrir el chat o copiar el texto.
- **Notificaciones push** al celular cuando entra una orden o una planta cruza su umbral de stock bajo.
- **Productos**: alta y edición con fotos (comprimidas en el navegador), miniatura para la tarjeta, visible u oculto, habilitado o sin stock.
- **Pantalla de stock** ordenada por prioridad (stock bajo primero) que guarda varias plantas juntas.
- **Ofertas y combos** con cupo y fecha de fin opcionales, y destacados para el inicio.
- **Compras a proveedores** que suman stock; editarlas o anularlas ajusta el inventario.
- **Dashboard** con ventas, órdenes, ticket promedio, ganancia, resumen de órdenes, stock bajo y el historial de los últimos 12 meses.

## Capturas

<p align="center">
  <img src="docs/assets/portada-administracion.webp" alt="Dashboard del panel en una notebook y una orden abierta en el celular" width="900" />
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/panel/ordenes-compu.webp" alt="Tablero de órdenes por estado" /></td>
    <td width="50%"><img src="docs/assets/panel/stock-compu.webp" alt="Pantalla de stock por prioridad" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Órdenes por estado, con filtro por ciudad</sub></td>
    <td align="center"><sub>Stock por prioridad, con guardado en grupo</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/panel/combos-compu.webp" alt="Lista de combos del panel" /></td>
    <td><img src="docs/assets/panel/dashboard-historial-compu.webp" alt="Dashboard con el historial de 12 meses" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Combos</sub></td>
    <td align="center"><sub>Historial de 12 meses</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/tienda/combo-compu.webp" alt="Ficha de un combo en la tienda" /></td>
    <td><img src="docs/assets/tienda/checkout-compu.webp" alt="Checkout en escritorio" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Ficha de un combo</sub></td>
    <td align="center"><sub>Checkout</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/celus-tienda.webp" alt="Cuatro pantallas de la tienda en celulares: inicio, ficha, carrito y pedido recibido" width="900" />
  <img src="docs/assets/celus-administracion.webp" alt="Cuatro pantallas del panel en celulares: dashboard, orden abierta, stock y combos" width="900" />
  <img src="docs/assets/portada-tema-oscuro.webp" alt="El panel en tema oscuro en notebook y celular" width="900" />
</p>

Todas las pantallas, en escritorio y celular, están en [docs/capturas.md](docs/capturas.md).

## Stack

| Parte | Tecnologías |
| --- | --- |
| Cliente (`client/`) | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, Recharts, dnd-kit, react-toastify |
| API (`api/`) | Node.js 22, Express 5, TypeScript, Drizzle ORM + drizzle-kit, mysql2, web-push, aws4fetch (R2) |
| Datos | MySQL 8 (local con Docker Compose, producción en Railway) |
| Imágenes | Carpeta local en desarrollo, Cloudflare R2 en producción |
| Mapas | Google Maps (búsqueda de direcciones y pin del checkout) |
| Calidad | ESLint, `tsc --noEmit`, tests con `node:test` (unitarios con fakes en memoria e integración contra MySQL), GitHub Actions |

## Arquitectura

La API está organizada en **módulos hexagonales** (puertos y adaptadores). Cada módulo vive en `api/src/modules/<módulo>/` y separa:

```text
api/src/
├── modules/
│   ├── orders/          # checkout, estados, seguimiento, eventos en vivo
│   ├── catalog/         # plantas, stock, ofertas, combos, familias, imágenes
│   ├── purchases/       # compras a proveedores
│   ├── statistics/      # dashboard (consultas de solo lectura)
│   ├── notifications/   # push al celular del panel
│   └── auth/            # login y sesión por cookie firmada
│       ├── domain/          # reglas puras: sin Express ni base de datos
│       ├── application/     # casos de uso y puertos (interfaces)
│       ├── infrastructure/  # adaptadores: MySQL con Drizzle, R2, web-push…
│       └── http/            # validación del request y router (fábrica que recibe sus casos de uso)
├── shared/              # Money (centavos), DomainError, UnitOfWork, errores HTTP, límite por IP
├── main/container.ts    # arma las dependencias a mano (inyección sin framework)
├── app.ts               # createApp(container): los tests de HTTP le pasan stubs
└── db/                  # schema.ts (fuente de verdad), migrate.ts, seed.ts
```

- Las reglas del negocio (precio con oferta y combos, flujo de estados, stock bajo, etiquetas automáticas) se prueban en `api/tests/unit` sin base de datos.
- Las escrituras que tocan varias tablas (checkout, compras, cancelaciones, stock en grupo) corren en una transacción con `UnitOfWork`.
- Los módulos se avisan por eventos: una orden nueva alimenta el tablero en vivo (SSE) y las notificaciones push.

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
pnpm --dir api db:seed              # catálogo, órdenes, una compra y un combo de prueba + usuario admin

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
| [Reglas de negocio](docs/reglas-de-negocio.md) | Órdenes, stock, ofertas, combos, etiquetas, compras, estadísticas |
| [Despliegue](docs/despliegue.md) | Vercel, Railway, R2 y variables de producción |
| [Capturas](docs/capturas.md) | Galería completa y cómo renovar las imágenes |
| [Importar plantas](api/import/README.md) | Carga masiva del catálogo desde un CSV |

## Equipo

Desarrollado por **Fabián Barzola** y **Marcos Coloma** para el vivero Entre Hojas.
