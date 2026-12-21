# Importar plantas desde un CSV

Carga muchas plantas de una vez. Cada fila pasa por las mismas validaciones
que el alta desde el panel, y las fotos van al storage configurado
(`IMAGE_STORAGE`: R2 en producción).

## 1. Armar el CSV

Lo más cómodo es una hoja de Google Sheets o Excel exportada como CSV (con `,`
o `;`, da igual). Copiá `plantas-ejemplo.csv` como punto de partida: trae el
catálogo de fotos que ya tiene el client, con **precios y stock de prueba**.

| Columna | Obligatoria | Formato |
| --- | --- | --- |
| `nombre` | sí | Texto, por ejemplo `Marble Queen` |
| `familia` | no | Texto, por ejemplo `Potus` |
| `precio` | sí | `7000` o `7000,50` (sin separador de miles) |
| `stock` | sí | Entero |
| `descuento` | no | Entero de 0 a 100 (vacío = 0) |
| `etiquetas` | no | Separadas por `\|`: ultimo, top, nuevo, volvio, elegido, limitada, regalo (oferta se pone sola) |
| `etiqueta` | no | La que se ve en la tarjeta (vacío = la primera de `etiquetas`) |
| `origen`, `tipo`, `descripcion` | no | Texto libre |
| `iluminacion`, `resistencia` | no | Poca, Media o Mucha |
| `tamano` | no | Pequeño, Mediano o Grande |
| `cuidado` | no | Fácil, Medio o Difícil |
| `pet_friendly` | no | sí / no (vacío = sin dato) |
| `habilitado` | no | sí / no (vacío = sí) |
| `imagenes` | no | Rutas de las fotos separadas por `\|`, relativas al CSV. JPG, PNG o WebP de hasta 5 MB |

Las fotos se suben tal cual: conviene que no pasen de ~1600 px de lado.

## 2. Correrlo contra la base de producción

Se corre desde tu compu (donde están el CSV y las fotos), apuntando a la base de
Railway:

1. En Railway, servicio MySQL > **Settings > Networking**, habilitá el
   **TCP Proxy** y anotá el host y el puerto públicos.
2. Creá `api/.env.import` (no se sube al repo) con:
   ```
   DB_HOST=<host público>
   DB_PORT=<puerto público>
   DB_NAME=<MYSQLDATABASE>
   DB_USER=<MYSQLUSER>
   DB_PASSWORD=<MYSQLPASSWORD>
   JWT_SECRET=cualquiera
   IMAGE_STORAGE=r2
   CLOUDFLARE_ACCOUNT_ID=...
   R2_ACCESS_KEY_ID=...
   R2_SECRET_ACCESS_KEY=...
   R2_BUCKET=...
   R2_PUBLIC_URL=...
   ```
3. Primero simulá, que no escribe nada y muestra todos los errores juntos:
   ```
   pnpm import-plants -- import/plantas.csv --dry-run --env-file .env.import
   ```
4. Si da todo ok, cargá de verdad sacando `--dry-run`.
5. Deshabilitá el TCP Proxy cuando termines: el tráfico por ahí se cobra.

Las plantas que ya existen (misma familia y nombre) se saltean, así que se puede
volver a correr después de corregir el archivo. Precios y stock se ajustan
después desde el panel.
