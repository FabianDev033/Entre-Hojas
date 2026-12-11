import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createECDH, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { Agent, createServer } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { generateVAPIDKeys } from "web-push";
import { WebPushSender } from "../../src/modules/notifications/infrastructure/web-push-sender.js";

// Un "servicio de push" https local, con un certificado propio generado para el test.
const hasOpenssl = (() => {
  try {
    execFileSync("openssl", ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

test("the sender posts an encrypted, VAPID-signed message and maps 404/410 to gone", { skip: !hasOpenssl }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "push-test-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  execFileSync("openssl", [
    "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "1",
    "-subj", "/CN=127.0.0.1", "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem"),
  ], { stdio: "ignore" });

  const received: { path: string; headers: Record<string, string | string[] | undefined>; bytes: number }[] = [];
  const server = createServer({ key: readFileSync(join(dir, "key.pem")), cert: readFileSync(join(dir, "cert.pem")) }, (request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      received.push({ path: request.url ?? "", headers: request.headers, bytes: Buffer.concat(chunks).length });
      response.statusCode = request.url === "/gone" ? 410 : request.url === "/missing" ? 404 : request.url === "/error" ? 500 : 201;
      response.end();
    });
  });
  server.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const base = `https://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const browser = createECDH("prime256v1");
  browser.generateKeys();
  const keys = { p256dh: browser.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
  const vapid = { ...generateVAPIDKeys(), subject: "mailto:test@example.com" };
  const sender = new WebPushSender(vapid, new Agent({ rejectUnauthorized: false }));
  const notification = { title: "Nueva orden #1", body: "Ana", url: "/admin/ordenes", tag: "orden-1" };

  assert.equal(await sender.send({ endpoint: `${base}/ok`, keys }, notification), "sent");
  const [request] = received;
  assert.equal(request!.headers["content-encoding"], "aes128gcm");
  assert.equal(request!.headers.urgency, "high");
  assert.equal(request!.headers.ttl, String(24 * 60 * 60));
  assert.match(String(request!.headers.authorization), new RegExp(`^vapid t=.+, k=${vapid.publicKey}$`));
  assert.ok(request!.bytes > JSON.stringify(notification).length, "the body is the encrypted payload");

  assert.equal(await sender.send({ endpoint: `${base}/gone`, keys }, notification), "gone");
  assert.equal(await sender.send({ endpoint: `${base}/missing`, keys }, notification), "gone");
  await assert.rejects(sender.send({ endpoint: `${base}/error`, keys }, notification));
});
