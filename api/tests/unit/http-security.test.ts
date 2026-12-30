import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import { clientOrigins } from "../../src/config/client-origins.js";
import { sameOriginWrites } from "../../src/shared/http/same-origin-writes.js";
import { rateLimit } from "../../src/shared/http/rate-limit.js";
import { FixedWindowLimiter } from "../../src/shared/infrastructure/fixed-window-limiter.js";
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
  sameOriginWrites(["https://tienda.example", "https://www.tienda.example"])(request, response, () => {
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
  assert.equal(run("POST", "https://www.tienda.example").passed, true);
  assert.equal(run("GET", "https://otro.example").passed, true);
  assert.equal(run("POST").passed, true);
});

test("CLIENT_ORIGIN acepta varias direcciones y rechaza las incompletas", () => {
  assert.deepEqual(clientOrigins("https://tienda.example"), ["https://tienda.example"]);
  assert.deepEqual(clientOrigins("https://www.tienda.example/, https://vieja.example"), [
    "https://www.tienda.example",
    "https://vieja.example",
  ]);
  assert.throws(() => clientOrigins("tienda.example"), /CLIENT_ORIGIN inválido/);
  assert.throws(() => clientOrigins("https://tienda.example,"), /CLIENT_ORIGIN inválido/);
});

test("SESSION_COOKIE_SAMESITE acepta lax, strict o none", () => {
  assert.equal(sessionCookieSameSite({}), "lax");
  assert.equal(sessionCookieSameSite({ SESSION_COOKIE_SAMESITE: "None" }), "none");
  assert.throws(() => sessionCookieSameSite({ SESSION_COOKIE_SAMESITE: "off" }), /inválido/);
});

test("el límite por IP corta con 429 y se reinicia al pasar la ventana", () => {
  let now = 0;
  const limiter = rateLimit({ limit: 2, windowMs: 1000, message: "Esperá", now: () => now });
  const hit = (ip: string) => {
    let status = 200;
    let retryAfter: string | undefined;
    const response = {
      setHeader: (_name: string, value: string) => (retryAfter = value),
      status(code: number) {
        status = code;
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Response;
    limiter({ ip, get: () => undefined } as unknown as Request, response, () => {});
    return { status, retryAfter };
  };
  assert.equal(hit("1.1.1.1").status, 200);
  assert.equal(hit("1.1.1.1").status, 200);
  assert.deepEqual(hit("1.1.1.1"), { status: 429, retryAfter: "1" });
  assert.equal(hit("2.2.2.2").status, 200, "otra IP tiene su propio cupo");
  now = 1000;
  assert.equal(hit("1.1.1.1").status, 200);
});

test("el contador descarta las claves vencidas y, si se llena, la más vieja", () => {
  let now = 0;
  const limiter = new FixedWindowLimiter({ limit: 1, windowMs: 1000, maxKeys: 2, now: () => now });
  assert.equal(limiter.hit("a"), 0);
  now = 500;
  assert.equal(limiter.hit("b"), 0);
  assert.equal(limiter.hit("a"), 1);
  assert.equal(limiter.hit("c"), 0, "entra y saca a la más vieja");
  assert.equal(limiter.hit("b"), 1, "la más nueva sigue contando");
  assert.equal(limiter.hit("a"), 0, "la descartada empieza de cero");
  now = 1500;
  assert.equal(limiter.hit("c"), 0, "la ventana de c venció");
});
