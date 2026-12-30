/**
 * Vista previa de los links compartidos. WhatsApp, Instagram y otros no ejecutan
 * el JavaScript de la tienda: solo leen el HTML, que es igual para todas las
 * páginas. vercel.json manda acá únicamente a esos lectores, y reciben la foto,
 * el nombre y el precio. Quien abre el link sigue recibiendo la tienda.
 *
 * Es un archivo suelto a propósito: corre en Vercel, aparte del cliente y sin Vite.
 */
const API_URL = "https://entre-hojas-production.up.railway.app";
/** Dirección de la tienda. Los links salen siempre con esta, aunque se haya compartido la vieja de Vercel. */
const SITE_URL = "https://www.entre-hojas.com";
const STORE = "Entre Hojas";
const DELIVERY = "Envío gratis en Villa Mercedes y San Luis. Pagás al recibir.";

interface Photo {
  url: string;
  tipo: string;
}

export interface SharedPlant {
  nombre: string;
  familia: string | null;
  precio: number;
  discount: number;
  stock: number;
  habilitado: boolean;
  imagenes: Photo[];
}

export interface SharedCombo {
  nombre: string;
  precio: number;
  disponibles: number;
  portada: string | null;
  imagenes: Photo[];
  plantas: { imagen: string | null }[];
}

export interface Preview {
  title: string;
  description: string;
  image?: string;
}

const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

const description = (price: number, isAvailable: boolean) =>
  `${money.format(price)}${isAvailable ? "" : " · Sin stock por ahora"}. ${DELIVERY}`;

/** Solo sirven las direcciones completas: las fotos viejas del catálogo son nombres de archivos de la tienda. */
const firstUrl = (urls: (string | null | undefined)[]) => urls.find((url) => url?.startsWith("https://")) ?? undefined;

export function plantPreview(plant: SharedPlant): Preview {
  // Misma cuenta que discountedUnit (src/utils/quantityOffer.ts); un test cuida que no se separen.
  const price = Math.round((Math.round(plant.precio * 100) * (100 - Math.max(0, plant.discount))) / 100) / 100;
  const photos = [...plant.imagenes].sort((a, b) => Number(b.tipo === "detail") - Number(a.tipo === "detail"));
  return {
    title: [plant.familia, plant.nombre].filter(Boolean).join(" "),
    description: description(price, plant.habilitado && plant.stock > 0),
    image: firstUrl(photos.map(({ url }) => url)),
  };
}

export function comboPreview(combo: SharedCombo): Preview {
  return {
    title: combo.nombre,
    description: description(combo.precio, combo.disponibles > 0),
    image: firstUrl([combo.portada, ...combo.imagenes.map(({ url }) => url), ...combo.plantas.map(({ imagen }) => imagen)]),
  };
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export function previewHtml(preview: Preview, pageUrl: string): string {
  const image = preview.image ?? new URL("/pwa/icon-512.png", pageUrl).href;
  const tags: [string, string][] = [
    ["og:type", "website"],
    ["og:locale", "es_AR"],
    ["og:site_name", STORE],
    ["og:title", preview.title],
    ["og:description", preview.description],
    ["og:url", pageUrl],
    ["og:image", image],
    ["og:image:alt", preview.title],
  ];
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<title>${escapeHtml(preview.title)}</title>
<meta name="description" content="${escapeHtml(preview.description)}">
<meta name="twitter:card" content="summary_large_image">
${tags.map(([property, content]) => `<meta property="${property}" content="${escapeHtml(content)}">`).join("\n")}
</head>
<body><h1>${escapeHtml(preview.title)}</h1><p>${escapeHtml(preview.description)}</p></body>
</html>`;
}

const html = (preview: Preview, pageUrl: string, status = 200) =>
  new Response(previewHtml(preview, pageUrl), {
    status,
    // Sin caché: comparte dirección con la página que ven las personas.
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") === "combo" ? "combo" : "detalle";
  const id = url.searchParams.get("id") ?? "";
  const generic: Preview = { title: STORE, description: DELIVERY };
  if (!/^\d{1,10}$/.test(id)) return html(generic, SITE_URL, 404);

  const pageUrl = `${SITE_URL}/${kind}/${id}`;
  try {
    const response = await fetch(`${API_URL}/api/${kind === "combo" ? "combos" : "plantas"}/${id}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 404) return html(generic, pageUrl, 404);
    if (!response.ok) return html(generic, pageUrl, 502);
    const data: unknown = await response.json();
    return html(kind === "combo" ? comboPreview(data as SharedCombo) : plantPreview(data as SharedPlant), pageUrl);
  } catch {
    return html(generic, pageUrl, 502);
  }
}
