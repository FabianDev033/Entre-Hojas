import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AddressInfo } from "node:net";

// Checks the public tracking endpoint without a database: malformed codes must
// be rejected before any query runs, and look the same as unknown orders.
process.env.DB_HOST = "127.0.0.1";
process.env.DB_NAME = "tracking_test";
process.env.DB_USER = "tracking_test";
process.env.JWT_SECRET = "local-tracking-test";

const { default: ordenService } = await import("../src/services/orden.service.js");
const lookups: string[] = [];
Object.assign(ordenService, {
  findByTrackingCode: async (code: string) => {
    lookups.push(code);
    return { id: 7, total: 100, items: [] };
  },
});

const { default: app } = await import("../src/app.js");
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

test("sequential order ids are not publicly readable", async () => {
  for (const path of ["/ordenes/1", "/ordenes/122"]) {
    const response = await fetch(baseUrl + path);
    assert.equal(response.status, 401, path);
  }
});

test("malformed tracking codes return 404 without querying", async () => {
  for (const code of ["1", "122", "not-a-uuid", "0B7C6F1E-2D3A-4B5C-8D9E-0F1A2B3C4D5E"]) {
    const response = await fetch(`${baseUrl}/ordenes/seguimiento/${code}`);
    assert.equal(response.status, 404, code);
  }
  assert.deepEqual(lookups, []);
});

test("a valid tracking code reaches the lookup", async () => {
  const code = "0b7c6f1e-2d3a-4b5c-8d9e-0f1a2b3c4d5e";
  const response = await fetch(`${baseUrl}/ordenes/seguimiento/${code}`);
  assert.equal(response.status, 200);
  assert.deepEqual(lookups, [code]);
});
