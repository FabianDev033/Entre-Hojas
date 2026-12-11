// Única fuente de la url de la API. Normaliza VITE_API_URL para que un valor
// sin "https://" no termine pidiendo rutas relativas al propio client (en
// Vercel eso devuelve index.html y la app se rompe al leer los datos).
const raw = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");

export const API_BASE_URL = !raw
  ? "http://localhost:3000"
  : /^https?:\/\//.test(raw)
    ? raw
    : `https://${raw}`;
