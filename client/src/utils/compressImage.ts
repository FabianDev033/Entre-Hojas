// Achica las fotos antes de subirlas: R2 las guarda y las sirve tal cual, y
// una foto de celular (3-5 MB) haría lenta la tienda. Nunca se sube el archivo
// original: puede traer datos ocultos, como la ubicación donde se sacó. Si el
// navegador no puede leer la foto, tira un error y no se sube nada.
const MAX_SIDE = 1600;
const QUALITY = 0.82;

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));

export async function compressImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Los navegadores que no codifican WebP devuelven PNG: ahí se usa JPEG.
  let blob = await toBlob(canvas, "image/webp");
  if (blob?.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg");
  if (!blob) throw new Error("No se pudo comprimir la imagen.");

  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  const name = `${file.name.replace(/\.[^.]+$/, "")}.${extension}`;
  return new File([blob], name, { type: blob.type });
}
