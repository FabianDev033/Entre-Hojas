# Entre Hojas · cliente

Tienda pública (`/`) y panel de administración (`/admin`, instalable como PWA) en React 19 + Vite + Tailwind 4.

```sh
pnpm install
cp .env.example .env   # VITE_API_URL vacío: Vite reenvía /api y /uploads a la API local (puerto 3000)
pnpm dev               # http://localhost:5173
pnpm lint
pnpm build             # tsc -b + vite build → dist/
```

- Rutas en `src/router/`, pantallas en `src/pages/main` (tienda) y `src/pages/admin` (panel).
- Debajo de `lg`, el panel usa vistas `Mobile*` propias (`useIsDesktop()`).
- Estilos con tokens en `src/index.css` y grilla de 4 px.
- En producción lo sirve Vercel según `vercel.json`.
- `api/share-preview.ts` es una función de Vercel, no parte del cliente: arma la vista previa (foto, nombre y precio) de los links de plantas y combos para WhatsApp y otros lectores que no ejecutan JavaScript.

Más contexto en el [README principal](../README.md) y en [docs/](../docs/README.md).
