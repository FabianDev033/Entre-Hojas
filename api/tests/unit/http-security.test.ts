import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import { sameOriginWrites } from "../../src/shared/http/same-origin-writes.js";
import { sessionCookieSameSite } from "../../src/modules/auth/http/session-cookie.js";

const run = (method: string, origin?: string) => {
  let status: number | undefined;
  let passed = false;
  const request = { method, headers: origin ? { origin } : {} } as Request;
  const response = {
    status(code: number) {
      status = code;
      return this;
    },
    json() {
      return this;
    },
  } as unknown as Response;
  sameOriginWrites("https://tienda.example")(request, response, () => {
    passed = true;
  });
  return { passed, status };
};

test("las escrituras desde otro origen se rechazan", () => {
  assert.deepEqual(run("POST", "https://otro.example"), { passed: false, status: 403 });
  assert.deepEqual(run("DELETE", "https://otro.example"), { passed: false, status: 403 });
});

test("pasan las escrituras del client, las lecturas y los pedidos sin Origin", () => {
  assert.equal(run("POST", "https://tienda.example").passed, true);
  assert.equal(run("GET", "https://otro.example").passed, true);
  assert.equal(run("POST").passed, true);
});

test("SESSION_COOKIE_SAMESITE acepta lax, strict o none", () => {
  assert.equal(sessionCookieSameSite({}), "lax");
  assert.equal(sessionCookieSameSite({ SESSION_COOKIE_SAMESITE: "None" }), "none");
  assert.throws(() => sessionCookieSameSite({ SESSION_COOKIE_SAMESITE: "off" }), /inválido/);
});
