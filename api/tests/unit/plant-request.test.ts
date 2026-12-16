import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlantCreate, parsePlantEdit } from "../../src/modules/catalog/http/plant.request.js";

const validInput = {
  nombre: "Potus", familia: "Potus", precio: 7000, discount: 0, etiqueta: "", etiquetas: [],
  origen: null, tipo: null, iluminacion: null, resistencia: null, tamano: null,
  cuidado: null, descripcion: null, imagenesEliminadas: [],
};

test("availability accepts only booleans and is omitted when older editors do not send it", () => {
  for (const habilitado of [true, false]) {
    assert.equal(parsePlantEdit({ ...validInput, habilitado }).details.habilitado, habilitado);
    assert.equal(parsePlantCreate({ ...validInput, stock: 8, habilitado }).details.habilitado, habilitado);
  }
  assert.ok(!Object.hasOwn(parsePlantEdit(validInput).details, "habilitado"));
  for (const habilitado of [null, "false", "true", 0, 1, [], {}]) {
    assert.throws(() => parsePlantEdit({ ...validInput, habilitado }), /habilitado/);
    assert.throws(() => parsePlantCreate({ ...validInput, stock: 8, habilitado }), /habilitado/);
  }
});

test("creation requires a valid initial stock and cannot set sales or remove existing images", () => {
  for (const stock of [0, 7, 2_147_483_647]) {
    assert.equal(parsePlantCreate({ ...validInput, stock }).stock, stock);
  }
  for (const stock of [undefined, null, "7", -1, 1.5, NaN, Infinity, 2_147_483_648]) {
    assert.throws(() => parsePlantCreate({ ...validInput, stock }), /stock inicial/);
  }
  assert.throws(() => parsePlantCreate(null));
  assert.throws(() => parsePlantCreate({ ...validInput, stock: 1, ventas: 8 }));
  assert.throws(() => parsePlantCreate({ ...validInput, stock: 1, imagenesEliminadas: [1] }));
  assert.throws(() => parsePlantCreate({ ...validInput, stock: 1, nombre: " " }));
});

test("editing accepts every label (dropping the automatic ones), preserves text and normalizes empty fields", () => {
  for (const etiqueta of ["", "promo", "oferta", "ultimo", "top", "nuevo", "volvio", "elegido", "limitada", "regalo"]) {
    const { details: data } = parsePlantEdit({ ...validInput, etiqueta, etiquetas: etiqueta ? [etiqueta] : [], discount: 10, nombre: "  Potus  ", familia: " " });
    assert.equal(data.etiqueta, etiqueta === "" || etiqueta === "promo" || etiqueta === "oferta" ? null : etiqueta);
    assert.equal(data.nombre, "Potus");
    assert.equal(data.familia, null);
  }
});

test("stock, sales and unknown fields cannot be submitted through the editor", () => {
  for (const field of ["stock", "ventas", "id", "actualizado"]) {
    assert.throws(() => parsePlantEdit({ ...validInput, [field]: 999 }));
  }
});

test("pet suitability accepts booleans and null, rejects coercion and supports older editors", () => {
  for (const petFriendly of [true, false, null]) {
    assert.equal(parsePlantEdit({ ...validInput, petFriendly }).details.petFriendly, petFriendly);
  }
  for (const petFriendly of ["Sí", "No", "true", "false", "", 0, 1, [], {}]) {
    assert.throws(() => parsePlantEdit({ ...validInput, petFriendly }), /petFriendly/);
  }
  assert.ok(!Object.hasOwn(parsePlantEdit(validInput).details, "petFriendly"));
});

test("the editor rejects malformed prices, discounts, texts and image IDs", () => {
  for (const precio of [-1, NaN, Infinity, 100_000_000, 10.123, "7000", null]) {
    assert.throws(() => parsePlantEdit({ ...validInput, precio }));
  }
  for (const discount of ["10", null]) {
    assert.throws(() => parsePlantEdit({ ...validInput, discount }));
  }
  assert.throws(() => parsePlantEdit({ ...validInput, etiquetas: "nuevo" }));
  assert.throws(() => parsePlantEdit({ ...validInput, familia: "x".repeat(101) }));
  assert.throws(() => parsePlantEdit({ ...validInput, imagenesEliminadas: ["1"] }));
  assert.throws(() => parsePlantEdit({ ...validInput, imagenesEliminadas: [-1] }));
  assert.deepEqual(parsePlantEdit({ ...validInput, imagenesEliminadas: [1, 1, 2] }).removedImageIds, [1, 2]);
});
