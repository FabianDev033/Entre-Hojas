import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

// Login real contra MySQL con un usuario temporal que se borra al final.
test("an admin logs in with a cookie session, reads it back and logs out", { skip: process.env.RUN_DB_TESTS !== "1" }, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const app = await (await import("./helpers/app.js")).loadApp();
  const { container } = await import("../src/main/container.js");
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/auth`;
  const user = `admin-${randomUUID().slice(0, 8)}`;
  const login = (password: string) =>
    fetch(`${base}/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user, password }) });
  const openSession = async (password: string) => ((await login(password)).headers.get("set-cookie") ?? "").split(";")[0];
  const sessionStatus = async (cookie: string) => (await fetch(`${base}/me`, { headers: { cookie } })).status;
  const tokenHash = (cookie: string) => createHash("sha256").update(cookie.replace("auth_token=", "")).digest("hex");
  try {
    assert.equal(await container.setPassword.execute(user, "clave-de-prueba"), "created");
    assert.equal((await login("incorrecta")).status, 401);
    assert.equal((await fetch(`${base}/login`, { method: "POST" })).status, 400);

    const response = await login("clave-de-prueba");
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await response.json()).user.user, user);
    const cookie = response.headers.get("set-cookie") ?? "";
    assert.match(cookie, /auth_token=.+; Max-Age=28800; Path=\/api;.*HttpOnly/);
    const session = cookie.split(";")[0];

    const me = await fetch(`${base}/me`, { headers: { cookie: session } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).user.user, user);
    assert.equal((await fetch(`${base}/me`)).status, 401);

    const logout = await fetch(`${base}/logout`, { method: "POST", headers: { cookie: session } });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie") ?? "", /auth_token=;/);
    assert.equal(await sessionStatus(session), 401, "la cookie copiada no sirve después de salir");

    // Una sesión vencida no vale y se borra con el próximo login.
    const expired = await openSession("clave-de-prueba");
    await pool.execute("UPDATE sesiones SET vence = ? WHERE token_hash = ?", [new Date(Date.now() - 60_000), tokenHash(expired)]);
    assert.equal(await sessionStatus(expired), 401);
    const devices = [await openSession("clave-de-prueba"), await openSession("clave-de-prueba")];
    const [rows] = await pool.query("SELECT token_hash FROM sesiones WHERE token_hash = ?", [tokenHash(expired)]);
    assert.deepEqual(rows, []);

    // Cambiar la contraseña cierra las sesiones de todos los dispositivos.
    for (const device of devices) assert.equal(await sessionStatus(device), 200);
    assert.equal(await container.setPassword.execute(user, "nueva-clave-segura"), "updated");
    for (const device of devices) assert.equal(await sessionStatus(device), 401);
    assert.equal((await login("clave-de-prueba")).status, 401);
    const last = await openSession("nueva-clave-segura");
    assert.equal(await sessionStatus(last), 200);

    // Cambiar de IP o de mayúsculas no da más intentos sobre el mismo usuario.
    const guess = (attempt: number) =>
      fetch(`${base}/login`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${attempt}` },
        body: JSON.stringify({ user: attempt % 2 ? user : user.replace("admin", "ÁDMIN"), password: "incorrecta" }),
      });
    for (let attempt = 1; attempt <= 5; attempt++) assert.equal((await guess(attempt)).status, 401);
    const blocked = await guess(6);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);
    // Borrar el usuario también cierra sus sesiones.
    await pool.execute("DELETE FROM users WHERE user = ?", [user]);
    assert.equal(await sessionStatus(last), 401);
  } finally {
    await pool.execute("DELETE FROM users WHERE user = ?", [user]);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
