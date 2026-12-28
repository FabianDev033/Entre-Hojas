export type DescriptionBlock = { type: "text" | "title"; text: string } | { type: "list"; items: string[] };

const LIST_ITEM = /^[-–•*]\s+/;

/**
 * Arma la descripción que escribió Pedro en el panel: los renglones que empiezan
 * con guion son una lista y las preguntas sueltas ("¿Qué debo tener en cuenta?")
 * un subtítulo. Las descripciones viejas, cargadas de corrido, se separan en un
 * renglón por oración.
 */
export function descriptionBlocks(description: string): DescriptionBlock[] {
  const text = description.replace(/\r\n?/g, "\n").trim();
  const lines = (text.includes("\n") ? text : text.replace(/\. +/g, ".\n"))
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const blocks: DescriptionBlock[] = [];
  for (const line of lines) {
    const last = blocks.at(-1);
    if (LIST_ITEM.test(line)) {
      const item = line.replace(LIST_ITEM, "");
      if (last?.type === "list") last.items.push(item);
      else blocks.push({ type: "list", items: [item] });
    } else {
      blocks.push({ type: /^¿[^?]{1,80}\?$/.test(line) ? "title" : "text", text: line });
    }
  }
  return blocks;
}
