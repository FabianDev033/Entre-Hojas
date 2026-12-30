# Despliegue

[Índice de documentación](README.md)

```text
 Navegador ──► Vercel (client/dist) ──/api/*──► Railway: API (api/Dockerfile) ──► Railway: MySQL
                                                         │
                                                         └──► Cloudflare R2 (fotos)
```

## Cliente en Vercel

- Root Directory: `client`. Todo lo demás lo define `client/vercel.json`: instala pnpm 11.11.0 fuera del proyecto, corre `pnpm build` y publica `dist/`.
- `vercel.json` reenvía `/api/*` a la API de Railway y el resto a `index.html` (rutas de React Router).
- `vercel.json` también define los encabezados de seguridad. La `Content-Security-Policy` impide mostrar la tienda dentro de otra página; no limita de dónde se cargan scripts ni imágenes.
- Variables: `VITE_API_URL` **vacía** (mismo origen gracias al reenvío) y `VITE_GOOGLE_MAPS_API_KEY` (con Places, Geocoding y Maps JavaScript API habilitadas, para el pin del checkout). Son de build: si cambian, hay que redeployar.
- `PROXY_SECRET`: el mismo valor que en Railway. Vercel lo agrega a cada pedido a `/api` (`routes` en `vercel.json`) y así la API sabe que puede confiar en la IP del visitante que informa Vercel. Va sin el prefijo `VITE_`: con él quedaría publicado en el JavaScript de la tienda.

- Dominio: `www.entre-hojas.com`; `entre-hojas.com` redirige ahí. La dirección vieja (`entre-hojas-ashen.vercel.app`) también lleva a la tienda nueva, salvo `/admin`, que sigue andando para los celus que tienen el panel instalado desde ahí.

Si cambia la URL de Railway, actualizá el `destination` de `vercel.json`.

## API en Railway

- Root Directory: `api`. Railway detecta `api/Dockerfile`.
- Al arrancar, el contenedor aplica las migraciones pendientes y después levanta el servidor. Con una sola instancia alcanza; con varias habría que mover la migración a un paso aparte.
- Health check: `GET /health`.
- Cada intento de entrar al panel deja una línea en el log (`Login:` o `Login rechazado:`) con usuario e IP.

| Variable | Valor en producción |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Los del MySQL de Railway (referencias a sus variables). `DB_HOST` tiene que ser el privado, `*.railway.internal`; con cualquier otro host la conexión va por TLS |
| `CLIENT_ORIGIN` | Las direcciones desde las que se usa la tienda, separadas por coma: `https://www.entre-hojas.com,https://entre-hojas-ashen.vercel.app`. Desde una que no esté acá se ven las plantas, pero no se puede comprar ni entrar al panel |
| `SESSION_COOKIE_SAMESITE` | `lax` (el navegador ve un solo sitio gracias al reenvío de Vercel) |
| `NODE_ENV` | `production` |
| `PROXY_SECRET` | Aleatorio (`openssl rand -hex 32`), igual que en Vercel. Con él, los límites del checkout y del login cuentan por visitante. Si falta o no coincide, la tienda funciona igual pero usa la IP que informa Railway |
| `TRUST_PROXY` | Sin definir (por defecto `true`): la IP que informa Railway sale de `X-Forwarded-For` |
| `IMAGE_STORAGE` | `r2` |
| `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` | Del bucket de R2 y su token "Object Read & Write" |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | De `pnpm push:keys`; no cambiarlas después |

No uses `IMAGE_STORAGE=local` en Railway: el disco del contenedor se borra en cada deploy.

El primer usuario del panel se crea con `pnpm create-user` apuntando a la base de producción (por ejemplo con un `.env.produccion` local y el proxy TCP de Railway, que va por TLS). Apagá el proxy al terminar. No corras `db:seed` en producción.

## Fotos en Cloudflare R2

- Las fotos salen de `https://fotos.entre-hojas.com`, el dominio conectado al bucket (en R2, **Settings → Custom Domains**). Ese es el valor de `R2_PUBLIC_URL`, sin `/` final.
- Cloudflare exige que el DNS del dominio esté ahí. El dominio sigue comprado en Vercel, pero los registros se cambian en Cloudflare; los de la tienda van en **DNS only**.
- La base guarda la dirección completa de cada foto. Si cambia el dominio, primero se cambia `R2_PUBLIC_URL` y después se pasan las guardadas con una migración, como `0011_fotos_dominio.sql`. Con la dirección anterior se siguen viendo mientras esté activa, pero la API no las borra del bucket al eliminarlas.

## Checklist de una versión

1. PR con la CI en verde y mergeado a `main`.
2. Si hay migración nueva, backup de la base de Railway antes del deploy.
3. Deploy desde `main` en Vercel y Railway (automático si está conectado el repo).
4. Probar en el celu: tienda, una compra de prueba, que llegue el push y cancelar esa orden (devuelve el stock).
