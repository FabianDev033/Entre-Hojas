/** WhatsApp de Entre Hojas (el mismo de Nosotros), en formato internacional para wa.me. */
export const STORE_WHATSAPP = "5492657202434";

/** Link para abrir un chat con la tienda con un mensaje ya escrito. */
export const whatsappLink = (text: string) =>
  `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(text)}`;
