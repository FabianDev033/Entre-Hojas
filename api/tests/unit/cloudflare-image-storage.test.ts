import assert from "node:assert/strict";
import { test } from "node:test";
import { CloudflareImageStorage } from "../../src/modules/catalog/infrastructure/cloudflare-image-storage.js";
import { imageStorageConfig } from "../../src/config/images.js";

const config = { accountId: "acc", apiToken: "tok", accountHash: "HASH", variant: "public" };

interface Call {
  url: string;
  init: RequestInit;
}

const fakeFetch = (respond: (call: Call) => Response) => {
  const calls: Call[] = [];
  const fetch = (async (url: string | URL | Request, init: RequestInit = {}) => {
    const call = { url: String(url), init };
    calls.push(call);
    return respond(call);
  }) as typeof globalThis.fetch;
  return { calls, fetch };
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("save sube la imagen y devuelve la url de entrega", async () => {
  const { calls, fetch } = fakeFetch(() => json({ success: true, result: { id: "abc-123" } }));
  const storage = new CloudflareImageStorage(config, fetch);

  const url = await storage.save(new Uint8Array([1, 2, 3]), "webp");

  assert.equal(url, "https://imagedelivery.net/HASH/abc-123/public");
  assert.equal(calls[0].url, "https://api.cloudflare.com/client/v4/accounts/acc/images/v1");
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(calls[0].init.headers, { Authorization: "Bearer tok" });
  const file = (calls[0].init.body as FormData).get("file") as File;
  assert.equal(file.type, "image/webp");
  assert.equal(file.size, 3);
});

test("save falla si Cloudflare rechaza la subida", async () => {
  const { fetch } = fakeFetch(() => json({ success: false, errors: [{ code: 5400, message: "Bad request" }] }, 400));
  const storage = new CloudflareImageStorage(config, fetch);

  await assert.rejects(storage.save(new Uint8Array([1]), "png"), /HTTP 400.*5400 Bad request/);
});

test("remove borra solo imágenes de esta cuenta", async () => {
  const { calls, fetch } = fakeFetch(() => new Response(null, { status: 200 }));
  const storage = new CloudflareImageStorage(config, fetch);

  await storage.remove("https://imagedelivery.net/HASH/abc-123/public");
  await storage.remove("https://imagedelivery.net/OTRA/xyz/public");
  await storage.remove("/uploads/foto.jpg");
  await storage.remove("monstera");

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.cloudflare.com/client/v4/accounts/acc/images/v1/abc-123");
  assert.equal(calls[0].init.method, "DELETE");
});

test("remove no rompe el comando si Cloudflare falla", async () => {
  const { fetch } = fakeFetch(() => {
    throw new Error("sin red");
  });
  const storage = new CloudflareImageStorage(config, fetch);
  const original = console.error;
  console.error = () => {};
  try {
    await storage.remove("https://imagedelivery.net/HASH/abc-123/public");
  } finally {
    console.error = original;
  }
});

test("IMAGE_STORAGE elige el adaptador y valida las variables", () => {
  assert.deepEqual(imageStorageConfig({}), { kind: "local" });
  assert.throws(() => imageStorageConfig({ IMAGE_STORAGE: "s3" }), /IMAGE_STORAGE inválido/);
  assert.throws(
    () => imageStorageConfig({ IMAGE_STORAGE: "cloudflare", CLOUDFLARE_ACCOUNT_ID: "acc" }),
    /CLOUDFLARE_IMAGES_TOKEN, CLOUDFLARE_IMAGES_HASH/,
  );
  assert.deepEqual(
    imageStorageConfig({
      IMAGE_STORAGE: "cloudflare",
      CLOUDFLARE_ACCOUNT_ID: "acc",
      CLOUDFLARE_IMAGES_TOKEN: "tok",
      CLOUDFLARE_IMAGES_HASH: "HASH",
    }),
    { kind: "cloudflare", config },
  );
});
