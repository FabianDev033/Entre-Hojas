# Capturas y GIF

[Índice de documentación](README.md)

Las imágenes de `docs/assets/` salen de la app real corriendo en local con los datos inventados del seed. El script `docs/demo/capturar.cjs` las regenera todas.

## Requisitos

- La app levantada en local (`pnpm dev`) sobre una base recién sembrada (`pnpm --dir api db:seed`).
- [Playwright](https://playwright.dev) con Chromium: `npm install -g playwright && npx playwright install chromium`.
- `ffmpeg` en el PATH, para pasar los videos a GIF.

## Regenerar

```sh
DEMO_PASSWORD=<tu SEED_ADMIN_PASSWORD> node docs/demo/capturar.cjs
```

En Windows (PowerShell): `$env:DEMO_PASSWORD="..."; node docs/demo/capturar.cjs`.

El script:

1. Entra como admin y prepara la escena: oferta destacada "3 x $25.000" en la Monstera Deliciosa, dos plantas con stock bajo y seis órdenes de clientes inventados en distintos estados.
2. Saca las capturas fijas en escritorio (1440×900) y celular (390×844).
3. Graba tres videos con Playwright y los convierte a GIF con una paleta propia:
   - `demo-tienda.gif`: compra con la oferta por cantidad en el celu.
   - `demo-ordenes-en-vivo.gif`: entra una orden nueva al tablero y se arrastra a "Listo para envío".
   - `demo-panel-celu.gif`: inicio, órdenes y filtro de stock bajo en el celu.

Solo corre contra `localhost`: crea órdenes y cambia datos. Cada corrida suma una orden nueva (la del GIF en vivo); para capturas prolijas, resembrá antes con `docker compose down -v`, `db:migrate` y `db:seed`.

## Reglas

- Nunca capturar producción ni datos reales de clientes.
- Si una pantalla cambia en un PR, regenerar las imágenes en ese mismo PR.
- Mantener los GIF cortos (menos de 15 segundos y de 2 MB) para que el README cargue rápido.
