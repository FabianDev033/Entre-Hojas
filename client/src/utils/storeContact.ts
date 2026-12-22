/** WhatsApp de Entre Hojas (el mismo de Nosotros), en formato internacional para wa.me. */
export const STORE_WHATSAPP = "5492657783109";

/** El mismo número, como se muestra en la página. */
export const STORE_WHATSAPP_DISPLAY = "2657 78-3109";

/** Link para abrir un chat con la tienda con un mensaje ya escrito. */
export const whatsappLink = (text: string) =>
  `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(text)}`;
