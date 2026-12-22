import assert from "node:assert/strict";
import { test } from "node:test";
import { getDeliveryCityFromAddress, getDeliveryCityFromCoordinates, shortAddress } from "../src/utils/location.ts";
import { isValidPhone } from "../src/utils/phone.ts";
import { filterPlants } from "../src/utils/productSearch.ts";

test("la dirección corta saca lo que agrega Google y conserva el barrio", () => {
  for (const [full, short] of [
    ["Guayaquil 66, D5732 Villa Mercedes, San Luis, Argentina, Villa Mercedes", "Guayaquil 66, Villa Mercedes"],
    ["Mzna 4522 casa 18, B° Feliciano, Villa Mercedes", "Mzna 4522 casa 18, B° Feliciano, Villa Mercedes"],
    ["Junín 100, D5700 San Luis, Argentina", "Junín 100, San Luis"],
    ["Villa Mercedes", "Villa Mercedes"],
    ["", ""],
  ]) {
    assert.equal(shortAddress(full), short);
  }
  assert.equal(shortAddress(null), "");
});

test("la ciudad de entrega sale de la dirección o del pin, y fuera de zona no hay", () => {
  assert.equal(getDeliveryCityFromAddress("Mitre 10, VILLA MERCEDES, San Luis"), "Villa Mercedes");
  assert.equal(getDeliveryCityFromAddress("Mitre 10, San Luis"), "San Luis");
  assert.equal(getDeliveryCityFromAddress("Mitre 10, Mendoza"), null);
  assert.equal(getDeliveryCityFromCoordinates(-33.68, -65.46), "Villa Mercedes");
  assert.equal(getDeliveryCityFromCoordinates(-33.3, -66.33), "San Luis");
  assert.equal(getDeliveryCityFromCoordinates(-32.89, -68.84), null);
});

test("el teléfono necesita código de área", () => {
  assert.equal(isValidPhone("2657 12-3456"), true);
  assert.equal(isValidPhone("+54 9 2657 123456"), true);
  assert.equal(isValidPhone("12-3456"), false);
  assert.equal(isValidPhone("1".repeat(16)), false);
});

test("la búsqueda ignora acentos y mayúsculas y mira nombre y familia", () => {
  const plants = [
    { name: "Común", family: "Potus" },
    { name: "Adansonii", family: "Monstera" },
  ];
  assert.deepEqual(filterPlants(plants, "POTUS comun"), [plants[0]]);
  assert.deepEqual(filterPlants(plants, "  "), plants);
  assert.deepEqual(filterPlants(plants, "potus adansonii"), []);
});
