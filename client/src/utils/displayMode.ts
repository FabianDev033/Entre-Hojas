/**
 * true cuando el panel corre como app instalada (PWA), no en una pestaña.
 * En ese modo el panel no ofrece ir a la tienda: la app es solo el admin.
 * iOS usa `navigator.standalone` en vez del media query.
 */
export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
