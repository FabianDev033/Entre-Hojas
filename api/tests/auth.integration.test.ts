import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

    assert.equal(await container.setPassword.execute(user, "nueva-clave-segura"), "updated");
    assert.equal((await login("clave-de-prueba")).status, 401);
    assert.equal((await login("nueva-clave-segura")).status, 200);
  } finally {
    await pool.execute("DELETE FROM users WHERE user = ?", [user]);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
