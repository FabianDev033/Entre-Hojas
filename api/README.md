# Entre Hojas API

## Disponibilidad de productos

`plantas.habilitado` indica si el producto se puede comprar; los productos nuevos quedan habilitados. El formulario guarda el interruptor con los demás cambios;
el catálogo mantiene visibles los productos deshabilitados o con stock cero y el checkout impide comprarlos.

## Arquitectura

La API está migrando de MVC (`models/`, `services/`, `controllers/`, `routes/`) a
puertos y adaptadores, módulo por módulo. Lo ya migrado vive en `src/modules/<módulo>/`:

- `domain/`: reglas de negocio puras, sin Express ni base de datos (por ejemplo, el precio y la validación de stock del checkout).
- `application/`: casos de uso y los puertos (interfaces) que necesitan.
- `infrastructure/`: implementaciones de los puertos (MySQL con Drizzle).
- `http/`: validación del request y el router de Express. Cada router es una fábrica (`createOrdersRouter(...)`) que recibe sus casos de uso; no importa el container.

`src/shared/` tiene lo común (`Money` en centavos, `DomainError`, la unidad de
trabajo transaccional y lo de HTTP: errores, `asyncHandler`, límite por IP) y
`src/main/container.ts` arma las dependencias. `server.ts` se las pasa a
`createApp(container)`; los tests de HTTP le pasan stubs (`tests/helpers/stub-app.ts`). Migrado hasta ahora: órdenes (checkout, listado, detalle,
cambio de estado y seguimiento). Las consultas de lectura usan un "read model"
(`OrderReadModel`) que arma la vista con SQL, sin pasar por el dominio.

## Setup

1. Levantá MySQL con `docker compose up -d` desde la raíz del repo (o usá un MySQL 8 propio con charset `utf8mb4`).
2. Copiá `.env.example` a `.env` y completá `JWT_SECRET` y `SEED_ADMIN_PASSWORD`.
3. `pnpm db:migrate` aplica las migraciones de `migrations/` (se puede correr siempre; solo aplica las pendientes).
4. `pnpm db:seed` carga datos de ejemplo inventados y crea el usuario administrador.
5. `pnpm dev` levanta la API.

## Esquema y migraciones

El esquema está definido en `src/db/schema.ts` con Drizzle ORM y es la fuente de verdad.
Para cambiarlo: editá `schema.ts`, corré `pnpm db:generate` para crear la migración SQL
en `migrations/`, revisala y commiteala junto con el cambio. `pnpm db:migrate` la aplica.
No edites migraciones ya commiteadas: agregá una nueva.

Las consultas existentes siguen usando SQL con mysql2; se van pasando a Drizzle
módulo por módulo durante la migración de arquitectura.

## Seguimiento de órdenes

La página pública de la orden usa `GET /api/ordenes/seguimiento/:codigo`, donde
`codigo` es un UUID aleatorio que devuelve el checkout (`trackingCode`). Responde
solo estado, ítems, total, medio de pago y los datos de contacto que cargó el
cliente; no expone coordenadas ni ids internos. Un código mal formado o
inexistente responde 404. `GET /api/ordenes/:id` requiere sesión de administrador.

The health check is `GET /health`. All application endpoints are under `/api`.

## Product editor

The administrative editor uses `GET /api/productos/:id/edicion` and
`PATCH /api/productos/:id/edicion`, both requiring an administrator session.
Stock and sales are read-only in this editor; stock additions keep using their existing endpoint.
The add-product page reuses this form with empty fields, discount and initial stock
set to zero. Initial stock is editable only during creation; sales start at zero
and continue to be calculated from confirmed or delivered orders.
Creation uses authenticated `POST /api/productos` with multipart data in the same
format as editing, adding a required integer `stock` between 0 and 2147483647.
`imagenesEliminadas` must be empty. Product data, labels and image records are
created in one transaction, and failed saves remove newly uploaded files.
The existing JSON creation endpoint remains supported.
The editor uses fixed choices for size (`Pequeño`, `Mediano`, `Grande`), light and
resistance (`Poca`, `Media`, `Mucha`), and care (`Fácil`, `Medio`, `Difícil`).
These fields can also be left unspecified. Previous descriptions outside these
choices remain visible until an administrator selects a valid replacement.

Pet suitability uses `petFriendly`: `true` (Sí), `false` (No), or `null`
(Sin especificar), stored as a nullable BOOLEAN column.
The editor and the plant creation/update endpoints accept only JSON booleans or
null; strings such as `"Sí"` or `"false"` are rejected. Omitting the field when
updating preserves its current value. Plant list, detail and editor responses
return booleans or null, converting MySQL's 0/1 values. The storefront displays
the value in the product details.

The update accepts multipart form data: `datos` contains the editable plant fields
as JSON plus `imagenesEliminadas` (image IDs), and `imagenes` contains optional files.
Images must be JPG, PNG or WebP, up to 5 MB each and 10 new images per save.
Plant changes and image records are saved in one database transaction.

Uploaded files are stored in `api/uploads/` and served at `/uploads/`.
Keep this folder on persistent storage when deploying, and include it in backups.
Existing bundled images remain supported.

Labels are selected manually: `ultimo`, `top`, `nuevo`, `volvio`, `elegido`, `limitada`,
`regalo`, or no label. Assign any combination in `etiquetas`; `etiqueta` selects the one
shown on the storefront card and must belong to that list. If no labels are assigned,
`etiqueta` must be empty or null. `oferta` is automatic: the store adds it (and shows it
on the card) when the plant has a discount, an available quantity offer or is part of an
available combo. `oferta` and `promo` sent by the admin or a CSV are dropped. Store cards
also carry `combo` (first available combo with the plant) and the public plant detail
carries `combos`.
Existing plants retain their current label until edited. The catalog returns both
`labels` (all assigned labels) and `label` (the visible one), so offer filtering is
independent of the displayed badge.

## CRUD endpoints

| Resource | Base path |
| --- | --- |
| Clientes | `/api/clientes` |
| Plantas | `/api/plantas` |
| Imágenes | `/api/imagenes` |
| Órdenes | `/api/ordenes` |
| Usuarios | `/api/usuarios` |
| Detalles de orden | `/api/orden-detalles` |

The first five use the usual CRUD routes: `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, and `DELETE /:id`.

Plant searches:

- `GET /api/plantas/:id` returns every plant field plus its `imagenes` array.
- `GET /api/plantas/familia/:familia` returns `{ id, name, price, image, discount, label }` for each matching plant. `image` is the first image registered for that plant and `discount` is currently `0`, because the database has no discount field.
- `/api/productos` is an alias for `/api/plantas`, including both searches.

`orden_detalle` has a composite key in the schema, so a single detail is addressed as:

`/api/orden-detalles/:ordenId/:plantaId`

`POST /api/plantas` example:

```json
{
  "nombre": "Monstera deliciosa",
  "precio": 22500,
  "stock": 8,
  "familia": "Araceae"
}
```

The `plantas` API preserves the database field name `tamaño`; send that exact JSON key when using it.
