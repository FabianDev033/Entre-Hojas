const maxLength = 32;

/**
 * Recorta un nombre largo para los avisos flotantes ("Monstera deliciosa variegada…").
 * Los nombres admiten hasta 100 caracteres y sin esto el aviso ocupa cinco renglones en el celular.
 */
export function shortName(name: string): string {
  const clean = name.trim();
  if (clean.length <= maxLength) return clean;
  // Corta en un espacio para no dejar una palabra por la mitad.
  const cut = clean.slice(0, maxLength);
  return `${cut.slice(0, cut.lastIndexOf(" ") > maxLength / 2 ? cut.lastIndexOf(" ") : maxLength - 1)}…`;
}
