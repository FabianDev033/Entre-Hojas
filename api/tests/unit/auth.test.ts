import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import { Login, SetPassword, type UserAccounts } from "../../src/modules/auth/application/auth.js";
import { ScryptPasswordHasher } from "../../src/modules/auth/infrastructure/scrypt-password-hasher.js";
import { HmacSessionTokens } from "../../src/modules/auth/infrastructure/hmac-session-tokens.js";

const rejects = (code: string) => (error: unknown) => error instanceof DomainError && error.code === code;
const hasher = new ScryptPasswordHasher();
const tokens = new HmacSessionTokens(() => "secreto-de-prueba");

class InMemoryAccounts implements UserAccounts {
  users = new Map<string, { id: number; user: string; passwordHash: string }>();
  async findByName(user: string) {
    return this.users.get(user) ?? null;
  }
  async saveCredentials(user: string, passwordHash: string) {
    const existing = this.users.get(user);
    this.users.set(user, { id: existing?.id ?? this.users.size + 1, user, passwordHash });
    return existing ? "updated" : "created";
  }
}

test("el hash usa scrypt con sal y no acepta formatos desconocidos", async () => {
  const hash = await hasher.hash("contraseña larga");
  assert.match(hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.notEqual(hash, await hasher.hash("contraseña larga"), "cada hash tiene su sal");
  assert.equal(await hasher.verify("contraseña larga", hash), true);
  assert.equal(await hasher.verify("otra", hash), false);
  assert.equal(await hasher.verify("contraseña larga", "md5$x$y"), false);
});

test("login y cambio de contraseña", async () => {
  const accounts = new InMemoryAccounts();
  const setPassword = new SetPassword(accounts, hasher);
  const login = new Login(accounts, hasher, tokens);
  await assert.rejects(setPassword.execute("admin", "corta"), rejects("weak_password"));
  assert.equal(await setPassword.execute("admin", "primera-clave"), "created");
  const { user, session } = await login.execute("admin", "primera-clave");
  assert.deepEqual(user, { id: 1, user: "admin" });
  assert.deepEqual(tokens.verify(session.token), user);
  assert.equal(await setPassword.execute("admin", "segunda-clave"), "updated");
  await assert.rejects(login.execute("admin", "primera-clave"), rejects("invalid_credentials"));
  await assert.rejects(login.execute("nadie", "segunda-clave"), rejects("invalid_credentials"));
});

test("un token adulterado, de otro secreto o vencido no vale", (context) => {
  const { token } = tokens.issue({ id: 1, user: "admin" });
  const [header, , signature] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: "1", user: "otro", iat: 0, exp: 9_999_999_999 })).toString("base64url");
  for (const bad of [`${header}.${forged}.${signature}`, `${token}.extra`, "basura", ""]) {
    assert.throws(() => tokens.verify(bad), rejects("invalid_session"));
  }
  assert.throws(() => new HmacSessionTokens(() => "otro").verify(token), rejects("invalid_session"));
  assert.throws(() => new HmacSessionTokens(() => undefined).issue({ id: 1, user: "admin" }), /JWT_SECRET/);
  context.mock.timers.enable({ apis: ["Date"], now: Date.now() + 8 * 60 * 60 * 1000 + 1000 });
  assert.throws(() => tokens.verify(token), rejects("invalid_session"));
});
