import assert from "node:assert/strict";
import { test } from "node:test";
import { descriptionBlocks } from "../src/utils/descriptionBlocks.ts";

test("los guiones son una lista y las preguntas sueltas un subtítulo", () => {
  assert.deepEqual(descriptionBlocks("Es ideal para empezar.\r\n\r\n¿Qué debo tener en cuenta?\n\n- Pide luz.\n- Crece rápido."), [
    { type: "text", text: "Es ideal para empezar." },
    { type: "title", text: "¿Qué debo tener en cuenta?" },
    { type: "list", items: ["Pide luz.", "Crece rápido."] },
  ]);
});

test("un guion en medio del texto no arma una lista", () => {
  assert.deepEqual(descriptionBlocks("Luz media - alta\nRiego semanal"), [
    { type: "text", text: "Luz media - alta" },
    { type: "text", text: "Riego semanal" },
  ]);
});

test("las descripciones viejas de corrido van en un renglón por oración", () => {
  assert.deepEqual(descriptionBlocks("Pide luz. Crece rápido."), [
    { type: "text", text: "Pide luz." },
    { type: "text", text: "Crece rápido." },
  ]);
});
