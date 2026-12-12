// Única fuente de la url de la API.
// - Vacía (lo normal): mismo origen que la página. En desarrollo Vite reenvía
//   /api al backend local; en Vercel, vercel.json reenvía /api a Railway. Así la
//   cookie de sesión es del mismo sitio y ningún navegador la bloquea.
// - Con valor: la API en otro dominio. Se normaliza para que un valor sin
//   "https://" no termine pidiendo rutas relativas al propio client.
const raw = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");

export const API_BASE_URL = !raw ? "" : /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
