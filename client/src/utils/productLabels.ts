export const productLabels = [
  {
    value: "oferta",
    label: "OFERTA IMPERDIBLE",
    help: "Se pone sola cuando la planta tiene descuento, oferta por cantidad o está en un combo.",
    color: "bg-alt-dark",
    automatic: true,
  },
  {
    value: "ultimo",
    label: "¡Ultimos!",
    help: "Productos a los que les queda poco stock.",
    color: "bg-secondary",
  },
  {
    value: "top",
    label: "Más vendido",
    help: "El producto con más ventas de su familia durante un período, por ejemplo, los últimos 30 días.",
    color: "bg-secondary",
  },
  {
    value: "nuevo",
    label: "Nuevo",
    help: "Productos incorporados recientemente, por ejemplo, durante sus primeros 30 días.",
    color: "bg-primary-dark",
  },
  {
    value: "volvio",
    label: "Volvió",
    help: "Productos que estaban agotados y volvieron a tener stock.",
    color: "bg-primary-dark",
  },
  {
    value: "elegido",
    label: "Elegido de Entre Hojas",
    help: "Una recomendación de Entre Hojas por su belleza, calidad o relación entre tamaño y precio.",
    color: "bg-alt-dark",
  },
  {
    value: "limitada",
    label: "EDICION LIMITADA",
    help: "Variedades, ejemplares o partidas especiales con disponibilidad acotada.",
    color: "bg-alt-dark",
  },
  {
    value: "regalo",
    label: "Ideal para regalar",
    help: "Productos preparados para regalar, con maceta, presentación o algún detalle especial.",
    color: "bg-secondary",
  },
] as const;

/** Etiquetas que pone la tienda sola: no se eligen en el panel. */
export const isAutomaticLabel = (value: string) => value === "oferta" || value === "promo";

/** Las que Pedro elige a mano en el editor. */
export const manualProductLabels = productLabels.filter((option) => !isAutomaticLabel(option.value));
