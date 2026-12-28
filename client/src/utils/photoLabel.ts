/** Texto de cada foto para lectores de pantalla: "Potus Marble Queen, foto 2 de 6". */
export const photoLabel = (name: string, index: number, count: number) =>
  count > 1 ? `${name}, foto ${index + 1} de ${count}` : name;
