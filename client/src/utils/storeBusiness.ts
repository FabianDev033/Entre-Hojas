type BusinessDetail = {
  label: string;
  value: string;
  /** Si el dato se puede abrir (por ejemplo, el domicilio en Google Maps). */
  href?: string;
};

/**
 * Datos del negocio que se muestran en Nosotros. Completar entre comillas: los que
 * quedan vacíos no aparecen, y si están todos vacíos no se muestra el apartado.
 */
const TITULAR = "Pedro Martin Coloma"; // Nombre y apellido o razón social
const CUIT = ""; // 00-00000000-0
const DOMICILIO = "Barrio Sol Naciente, manzana 6068, casa 16, Villa Mercedes, San Luis";
// Google Maps no suele ubicar manzana y casa: el link abre el barrio.
const MAPA = "Barrio Sol Naciente, Villa Mercedes, San Luis, Argentina";
const ATENCION = "Pedro y Carlos, todos los días de 8 a 22 h";

const details: BusinessDetail[] = [
  { label: "Titular", value: TITULAR },
  { label: "CUIT", value: CUIT },
  {
    label: "Ubicación",
    value: DOMICILIO,
    href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAPA)}`,
  },
  { label: "Te atienden", value: ATENCION },
];

export const businessDetails = details.filter(({ value }) => value !== "");
