import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCsv, readPlantCsv } from "../../src/modules/catalog/cli/plant-csv.js";

test("parseCsv respeta comillas, separador ; y saltea filas vacías", () => {
  const { rows, lines } = parseCsv('﻿nombre;descripcion\r\n"Potus; común";"Dice ""hola""\ny sigue"\r\n;\r\nMonstera;x');
  assert.deepEqual(rows, [
    ["nombre", "descripcion"],
    ["Potus; común", 'Dice "hola"\ny sigue'],
    ["Monstera", "x"],
  ]);
  assert.deepEqual(lines, [1, 2, 5]);
});

test("una fila válida se convierte en ficha con stock y fotos", () => {
  const csv = [
    "Nombre,Familia,Precio,Stock,Descuento,Etiquetas,Tamaño,Pet friendly,Imagenes",
    'Lemon,Potus,"8000,50",35,10,oferta|nuevo,mediano,sí,fotos/lemon.webp|fotos/lemon2.jpg',
  ].join("\n");
  const { rows, errors } = readPlantCsv(csv);
  assert.deepEqual(errors, []);
  const [row] = rows;
  assert.equal(row.line, 2);
  assert.equal(row.stock, 35);
  assert.deepEqual(row.images, ["fotos/lemon.webp", "fotos/lemon2.jpg"]);
  assert.equal(row.details.nombre, "Lemon");
  assert.equal(row.details.precio.cents, 800_050);
  assert.equal(row.details.discount, 10);
  // "oferta" la pone la tienda sola (la planta tiene 10%): del CSV queda solo la manual.
  assert.deepEqual(row.details.etiquetas, ["nuevo"]);
  assert.equal(row.details.etiqueta, "nuevo");
  assert.equal(row.details.tamano, "Mediano");
  assert.equal(row.details.petFriendly, true);
  assert.equal(row.details.habilitado, true);
});

test("junta los errores de todas las filas con su número de línea", () => {
  const csv = [
    "nombre,precio,stock,etiquetas",
    "Sin precio,,3,",
    "Miles,7.000,3,",
    ",7000,3,",
    "Oferta sin descuento,7000,3,oferta",
    "Bien,7000,3,",
  ].join("\n");
  const { rows, errors } = readPlantCsv(csv);
  // Antes "oferta" sin descuento era un error; ahora la etiqueta se descarta y la fila entra.
  assert.deepEqual(rows.map((row) => row.details.nombre), ["Oferta sin descuento", "Bien"]);
  assert.deepEqual(
    errors.map((error) => error.line),
    [2, 3, 4],
  );
  assert.match(errors[1].message, /Línea 3: precio inválido "7.000"/);
});

test("rechaza encabezados desconocidos o incompletos", () => {
  const { errors } = readPlantCsv("nombre,precio,color\nPotus,7000,verde");
  assert.match(errors[0].message, /faltan columnas: stock; columnas desconocidas: color/);
});
