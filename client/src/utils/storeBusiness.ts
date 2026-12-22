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
const DOMICILIO = ""; // Calle y número, ciudad, provincia
const ATIENDEN = "Pedro y Carlos";
const HORARIO = "De 8 a 22 h";

const details: BusinessDetail[] = [
  { label: "Titular", value: TITULAR },
  { label: "CUIT", value: CUIT },
  {
    label: "Ubicación",
    value: DOMICILIO,
    href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(DOMICILIO)}`,
  },
  { label: "Te atienden", value: ATIENDEN },
  { label: "Horario de atención", value: HORARIO },
];

export const businessDetails = details.filter(({ value }) => value !== "");
