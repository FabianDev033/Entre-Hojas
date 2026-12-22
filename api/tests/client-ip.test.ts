import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import { createStubApp } from "./helpers/stub-app.js";

const secret = "secreto-de-prueba";
const checkoutLimit = 10;
const previousSecret = process.env.PROXY_SECRET;

before(() => {
  process.env.PROXY_SECRET = secret;
});
after(() => {
  if (previousSecret === undefined) delete process.env.PROXY_SECRET;
  else process.env.PROXY_SECRET = previousSecret;
});

/** Cada escenario usa una app nueva, así arranca con el contador en cero. */
async function withApp(scenario: (checkout: (headers: Record<string, string>) => Promise<number>) => Promise<void>) {
  const server = createStubApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ordenes/checkout`;
  try {
    // El cuerpo es inválido a propósito: responde 400 mientras hay cupo y 429 después.
    await scenario(async (headers) => (await fetch(url, { method: "POST", headers })).status);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

/** Pedido que llega por Vercel: Railway pisa X-Forwarded-For con la IP de Vercel. */
const viaVercel = (visitor: string, proxySecret = secret) => ({
  "x-forwarded-for": "76.76.21.1",
  "x-vercel-forwarded-for": visitor,
  "x-proxy-secret": proxySecret,
});

test("cada visitante que entra por Vercel tiene su propio cupo", () =>
  withApp(async (checkout) => {
    for (let i = 0; i < checkoutLimit; i++) assert.equal(await checkout(viaVercel("1.1.1.1")), 400);
    assert.equal(await checkout(viaVercel("1.1.1.1")), 429);
    assert.equal(await checkout(viaVercel("2.2.2.2")), 400);
  }));

test("sin el secreto correcto, cambiar la IP informada no da un cupo nuevo", () =>
  withApp(async (checkout) => {
    // "$PROXY_SECRET" es lo que manda Vercel si la variable no está cargada.
    for (let i = 0; i < checkoutLimit; i++) assert.equal(await checkout(viaVercel(`1.1.1.${i}`, "$PROXY_SECRET")), 400);
    assert.equal(await checkout(viaVercel("2.2.2.2", "x".repeat(secret.length))), 429);
    assert.equal(await checkout({ "x-forwarded-for": "76.76.21.1", "x-vercel-forwarded-for": "3.3.3.3" }), 429);
  }));

test("sin PROXY_SECRET configurado se usa la IP que resuelve Express", () =>
  withApp(async (checkout) => {
    delete process.env.PROXY_SECRET;
    try {
      for (let i = 0; i < checkoutLimit; i++) assert.equal(await checkout(viaVercel(`1.1.1.${i}`, "")), 400);
      assert.equal(await checkout(viaVercel("2.2.2.2", "")), 429);
    } finally {
      process.env.PROXY_SECRET = secret;
    }
  }));
