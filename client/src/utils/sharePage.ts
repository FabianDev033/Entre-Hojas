import { toast } from "react-toastify";

type ShareData = { title: string; text?: string; url?: string };

/**
 * Comparte la página: en el celu abre el menú nativo (WhatsApp, Instagram...);
 * donde no hay (la mayoría de las PC) copia el link y lo avisa.
 * Cerrar el menú nativo sin elegir nada no es un error.
 */
export async function sharePage({ title, text, url = window.location.href }: ShareData) {
  const data = { title, text, url };
  if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      // Otros errores (permiso, iframe): caemos a copiar el link.
    }
  }
  try {
    await copyText(url);
    toast.success("Link copiado. ¡Pegalo donde quieras compartirlo!");
  } catch {
    toast.info(`Copiá este link para compartir: ${url}`);
  }
}

export async function copyText(value: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }
  // http sin https (por ejemplo, probando en la red local): textarea + execCommand.
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("No se pudo copiar");
}
