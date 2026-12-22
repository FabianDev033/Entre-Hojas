import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { generateVAPIDKeys } from "web-push";

// Alta, actualización y baja de un dispositivo contra MySQL real. Solo toca la fila que crea.
test("an admin device subscribes, renews its keys and unsubscribes", { skip: process.env.RUN_DB_TESTS !== "1" }, async () => {
  const vapid = generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
  process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
  process.env.VAPID_SUBJECT = "mailto:test@example.com";
  const { default: pool } = await import("../src/config/database.js");
  const app = await (await import("./helpers/app.js")).loadApp();
  const { createAuthToken } = await import("./helpers/session.js");
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/push`;
  const { token } = await createAuthToken({ id: 1, user: "push-test" });
  const admin = { cookie: `auth_token=${token}`, "content-type": "application/json" };
  const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  const rows = async () =>
    (await pool.query("SELECT p256dh, auth, usuario_id FROM push_suscripciones WHERE endpoint = ?", [endpoint]))[0] as {
      p256dh: string;
      auth: string;
      usuario_id: number;
    }[];
  try {
    let response = await fetch(`${base}/clave-publica`, { headers: admin });
    assert.deepEqual(await response.json(), { publicKey: vapid.publicKey });

    const subscribe = (keys: { p256dh: string; auth: string }) =>
      fetch(`${base}/suscripciones`, { method: "POST", headers: admin, body: JSON.stringify({ endpoint, expirationTime: null, keys }) });
    assert.equal((await subscribe({ p256dh: "clave1", auth: "auth1" })).status, 204);
    assert.equal((await subscribe({ p256dh: "clave2", auth: "auth2" })).status, 204);
    assert.deepEqual(await rows(), [{ p256dh: "clave2", auth: "auth2", usuario_id: 1 }]);

    response = await fetch(`${base}/suscripciones`, { method: "POST", headers: admin, body: JSON.stringify({ endpoint: "http://x" }) });
    assert.equal(response.status, 400);
    response = await fetch(`${base}/prueba`, { method: "POST", headers: admin, body: JSON.stringify({ endpoint: `${endpoint}-otro` }) });
    assert.equal(response.status, 404);

    response = await fetch(`${base}/suscripciones`, { method: "DELETE", headers: admin, body: JSON.stringify({ endpoint }) });
    assert.equal(response.status, 204);
    assert.deepEqual(await rows(), []);
  } finally {
    await pool.query("DELETE FROM push_suscripciones WHERE endpoint = ?", [endpoint]);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
