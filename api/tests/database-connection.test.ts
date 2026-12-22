import assert from "node:assert/strict";
import { test } from "node:test";
import mysql from "mysql2/promise";
import { databaseConnection } from "../src/config/database-connection.js";

const env = { DB_HOST: "127.0.0.1", DB_NAME: "tienda", DB_USER: "api", DB_PASSWORD: "clave" };

test("fuera de la red privada la conexión a MySQL va por TLS", () => {
  for (const host of ["127.0.0.1", "localhost", "mysql.railway.internal"]) {
    const options = databaseConnection({ ...env, DB_HOST: host });
    assert.equal(options.allowPublicKeyRetrieval, true, host);
    assert.equal(options.ssl, undefined, host);
  }
  for (const host of ["algo.proxy.rlwy.net", "railway.internal.example.com"]) {
    const options = databaseConnection({ ...env, DB_HOST: host });
    assert.deepEqual(options.ssl, { rejectUnauthorized: false }, host);
    assert.equal(options.allowPublicKeyRetrieval, undefined, host);
  }
});

test("faltan variables de la base: corta con el nombre de la que falta", () => {
  assert.throws(() => databaseConnection({ ...env, DB_NAME: "" }), /DB_NAME/);
});

// MySQL recuerda a quién ya autenticó y con eso acepta un login corto. Al
// reiniciarse lo olvida y pide el login completo, que es el que puede fallar.
test("la API se conecta a un MySQL recién reiniciado", { skip: process.env.RUN_DB_TESTS !== "1" }, async (context) => {
  const first = await mysql.createConnection(databaseConnection());
  try {
    await first.query("FLUSH PRIVILEGES");
  } catch {
    context.skip("el usuario de la base no puede vaciar esa memoria");
    return;
  } finally {
    await first.end();
  }
  const second = await mysql.createConnection(databaseConnection());
  await second.end();
});
