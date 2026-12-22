/**
 * Texto de la descripción listo para mostrar con `whitespace-pre-line`: respeta
 * los saltos de línea que se escribieron en el panel. Las descripciones viejas,
 * cargadas de corrido, se siguen separando en una línea por oración.
 */
export function descriptionLines(description: string): string {
  const text = description.replace(/\r\n?/g, "\n").trim();
  return text.includes("\n") ? text.replace(/\n{3,}/g, "\n\n") : text.replace(/\. +/g, ".\n");
}
