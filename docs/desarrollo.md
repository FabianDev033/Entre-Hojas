# Desarrollo local

[Índice de documentación](README.md)

## Requisitos

- **Node.js 22**
- **Docker** (para MySQL 8; también sirve un MySQL 8 propio con `utf8mb4`)
- **pnpm 11.11.0**, instalado fuera del repo:

```sh
cd / && npm install -g pnpm@11.11.0
```

Por qué fuera: los lockfiles están en el formato de pnpm 11 (pnpm 10 dice que están rotos) y `api/package.json` declara `devEngines`, así que npm se niega a correr dentro del proyecto.

## Primera instalación

```sh
pnpm install                 # raíz: concurrently para pnpm dev
pnpm --dir api install
pnpm --dir client install

cp api/.env.example api/.env
cp client/.env.example client/.env
```

En `api/.env` completá `SEED_ADMIN_PASSWORD`: la contraseña del usuario `admin` que crea el seed (8 caracteres o más).

Los `DB_*` del ejemplo ya coinciden con `docker-compose.yml`. `IMAGE_STORAGE=local` guarda las fotos en `api/uploads/`.

En `client/.env`, dejá `VITE_API_URL` vacío: Vite reenvía `/api` y `/uploads` a la API en el puerto 3000. `VITE_GOOGLE_MAPS_API_KEY` solo hace falta para buscar direcciones y poner el pin en el checkout; sin ella, la dirección se escribe a mano.

## Base de datos

```sh
docker compose up -d          # MySQL 8 en 127.0.0.1:3306
pnpm --dir api db:migrate     # aplica solo las migraciones pendientes
pnpm --dir api db:seed        # catálogo de 15 plantas, órdenes, una compra y un combo inventados + admin
```

Para empezar de cero: `docker compose down -v` borra el volumen de MySQL; después repetí migrate y seed.

### Cambiar el esquema

`api/src/db/schema.ts` es la fuente de verdad.

1. Editá `schema.ts`.
2. `pnpm --dir api db:generate` crea la migración SQL en `api/migrations/`.
3. Revisala y commiteala junto con el cambio.
4. `pnpm --dir api db:migrate` la aplica.

Nunca edites una migración ya commiteada: agregá una nueva. En producción las migraciones se aplican solas al arrancar el contenedor.

## Levantar la app

```sh
pnpm dev
```

- Tienda: <http://localhost:5173>
- Panel: <http://localhost:5173/admin> (usuario `admin`)
- API: <http://localhost:3000/health>

El login tiene que hacerse desde `http://localhost:5173` (el valor de `CLIENT_ORIGIN`): la API rechaza escrituras desde otros orígenes, incluso `127.0.0.1`.

## Tests y chequeos

```sh
pnpm lint
pnpm typecheck
pnpm test                                   # unitarios de la API y del cliente
RUN_DB_TESTS=1 pnpm --dir api test          # + integración contra la base de api/.env
```

- `api/tests/unit`: reglas de dominio y casos de uso con fakes en memoria, sin base.
- `api/tests/unit/store-prices.test.ts`: compara los precios que muestra la tienda con los que cobra la API. Si cambiás una regla de precio en un lado, falla hasta que cambies el otro.
- `client/tests`: carrito, topes, direcciones y tablero de órdenes. Corren con Node, sin dependencias extra (22.18 o más nuevo).
- `api/tests/*.integration.test.ts`: endpoints reales contra MySQL. Corren de a uno (`--test-concurrency=1`) porque comparten la base. Usá una base de test o una que puedas resembrar.

La CI de GitHub Actions corre lo mismo en cada PR (con un MySQL de servicio) y además el lint, los tests y el build del cliente.

Un job aparte corre `pnpm audit` sobre las dependencias de producción. Si se pone en rojo no frena el merge: quiere decir que se publicó un aviso de seguridad y hay que actualizar ese paquete.

Una vez por mes, Dependabot abre PRs con las versiones nuevas de las dependencias, las acciones de la CI y la imagen de Node. Las versiones mayores se actualizan a mano.

## Probar desde el celular

1. Conectá la PC y el celu a la misma red Wi-Fi.
2. Con `VITE_API_URL` vacío, corré `pnpm dev`.
3. Abrí en el celu la dirección **Network** que muestra Vite, por ejemplo `http://192.168.0.10:5173`.

Si no abre, revisá que el firewall de Windows permita Node.js en redes privadas y que el Wi-Fi no aísle a los dispositivos (redes de invitados).

## Notificaciones push

1. `pnpm --dir api push:keys` genera un par de claves VAPID.
2. Copialas en `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`, y poné `VAPID_SUBJECT=mailto:tu-mail`.
3. Reiniciá la API, entrá al panel y activá los avisos desde la campana del encabezado.

Sin claves, el push queda apagado y el resto funciona igual. Los navegadores solo permiten push en `localhost` o HTTPS: desde el celu por IP local no se puede probar; usá el deploy. En iPhone hay que instalar el panel en la pantalla de inicio primero.

Cambiar las claves da de baja todos los celulares suscriptos.

## Importar plantas

`pnpm --dir api import-plants -- <archivo.csv> --dry-run` valida un CSV sin escribir nada. Formato y pasos en [api/import/README.md](../api/import/README.md).
