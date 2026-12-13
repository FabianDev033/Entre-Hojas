import assert from "node:assert/strict";
import { test } from "node:test";
import { R2ImageStorage } from "../../src/modules/catalog/infrastructure/r2-image-storage.js";
import { imageStorageConfig } from "../../src/config/images.js";

const config = {
  accountId: "acc",
  accessKeyId: "key",
  secretAccessKey: "secret",
  bucket: "fotos",
  publicUrl: "https://pub-123.r2.dev/",
};

const fakeFetch = (respond: (request: Request) => Response | Promise<Response>) => {
  const requests: Request[] = [];
  const fetch = async (request: Request) => {
    requests.push(request);
    return respond(request);
  };
  return { requests, fetch };
};

const quiet = async (run: () => Promise<void>) => {
  const original = console.error;
  console.error = () => {};
  try {
    await run();
  } finally {
    console.error = original;
  }
};

test("save sube un objeto firmado y devuelve su url pública", async () => {
  const { requests, fetch } = fakeFetch(() => new Response(null, { status: 200 }));
  const storage = new R2ImageStorage(config, fetch);

  const url = await storage.save(new Uint8Array([1, 2, 3]), "webp");

  const match = url.match(/^https:\/\/pub-123\.r2\.dev\/(plantas\/[a-f0-9-]{36}\.webp)$/);
  assert.ok(match, url);
  const [request] = requests;
  assert.equal(request.method, "PUT");
  assert.equal(request.url, `https://acc.r2.cloudflarestorage.com/fotos/${match[1]}`);
  assert.equal(request.headers.get("content-type"), "image/webp");
  assert.match(request.headers.get("authorization") ?? "", /^AWS4-HMAC-SHA256 Credential=key\/\d{8}\/auto\/s3\/aws4_request/);
  assert.deepEqual(new Uint8Array(await request.arrayBuffer()), new Uint8Array([1, 2, 3]));
});

test("save falla si R2 rechaza la subida", async () => {
  const { fetch } = fakeFetch(() => new Response("<Error>AccessDenied</Error>", { status: 403 }));
  const storage = new R2ImageStorage(config, fetch);

  await assert.rejects(storage.save(new Uint8Array([1]), "png"), /HTTP 403.*AccessDenied/);
});

test("remove borra solo objetos propios del bucket", async () => {
  const { requests, fetch } = fakeFetch(() => new Response(null, { status: 204 }));
  const storage = new R2ImageStorage(config, fetch);
  const own = "https://pub-123.r2.dev/plantas/0b8e7c52-6f4e-4c55-9d7a-3c1b2a4d5e6f.jpg";

  await storage.remove(own);
  await storage.remove("https://pub-123.r2.dev/otra-cosa/archivo.jpg");
  await storage.remove("https://imagedelivery.net/HASH/abc/public");
  await storage.remove("/uploads/foto.jpg");
  await storage.remove("monstera");

  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "DELETE");
  assert.equal(requests[0].url, "https://acc.r2.cloudflarestorage.com/fotos/plantas/0b8e7c52-6f4e-4c55-9d7a-3c1b2a4d5e6f.jpg");
});

test("remove no rompe el comando si R2 falla", async () => {
  const { fetch } = fakeFetch(() => {
    throw new Error("sin red");
  });
  const storage = new R2ImageStorage(config, fetch);
  await quiet(() => storage.remove("https://pub-123.r2.dev/plantas/0b8e7c52-6f4e-4c55-9d7a-3c1b2a4d5e6f.jpg"));
});

test("IMAGE_STORAGE elige local o r2, y r2 exige sus variables", () => {
  assert.deepEqual(imageStorageConfig({}), { kind: "local" });
  assert.throws(() => imageStorageConfig({ IMAGE_STORAGE: "cloudflare" }), /IMAGE_STORAGE inválido/);
  assert.throws(() => imageStorageConfig({ IMAGE_STORAGE: "r2", CLOUDFLARE_ACCOUNT_ID: "acc" }), /R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL/);
  assert.deepEqual(
    imageStorageConfig({
      IMAGE_STORAGE: "r2",
      CLOUDFLARE_ACCOUNT_ID: "acc",
      R2_ACCESS_KEY_ID: "key",
      R2_SECRET_ACCESS_KEY: "secret",
      R2_BUCKET: "fotos",
      R2_PUBLIC_URL: "https://pub-123.r2.dev/",
    }),
    { kind: "r2", config },
  );
});
