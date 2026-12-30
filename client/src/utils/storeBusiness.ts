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
const PIN = "-33.709418,-65.431480"; // Latitud y longitud que abre Google Maps
const ATENCION = "Pedro y Carlos, todos los días de 8 a 22 h";

const details: BusinessDetail[] = [
  { label: "Titular", value: TITULAR },
  { label: "CUIT", value: CUIT },
  {
    label: "Ubicación",
    value: DOMICILIO,
    href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(PIN)}`,
  },
  { label: "Te atienden", value: ATENCION },
];

export const businessDetails = details.filter(({ value }) => value !== "");
