import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import { Login, SetPassword } from "../../src/modules/auth/application/auth.js";
import type { UserAccounts } from "../../src/modules/auth/application/ports.js";
import { loginAttemptLimit } from "../../src/modules/auth/domain/auth.js";
import { FixedWindowLimiter } from "../../src/shared/infrastructure/fixed-window-limiter.js";
import { ScryptPasswordHasher } from "../../src/modules/auth/infrastructure/scrypt-password-hasher.js";
import { HmacSessionTokens } from "../../src/modules/auth/infrastructure/hmac-session-tokens.js";

const rejects = (code: string) => (error: unknown) => error instanceof DomainError && error.code === code;
const hasher = new ScryptPasswordHasher();
const tokens = new HmacSessionTokens(() => "secreto-de-prueba");

class InMemoryAccounts implements UserAccounts {
  users = new Map<string, { id: number; user: string; passwordHash: string }>();
  // Como MySQL: no distingue mayúsculas.
  async findByName(user: string) {
    return this.users.get(user.toLowerCase()) ?? null;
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
  const login = new Login(accounts, hasher, tokens, new FixedWindowLimiter(loginAttemptLimit));
  await assert.rejects(setPassword.execute("admin", "corta"), rejects("weak_password"));
  assert.equal(await setPassword.execute("admin", "primera-clave"), "created");
  const { user, session } = await login.execute("admin", "primera-clave");
  assert.deepEqual(user, { id: 1, user: "admin" });
  assert.deepEqual(tokens.verify(session.token), user);
  assert.equal(await setPassword.execute("admin", "segunda-clave"), "updated");
  await assert.rejects(login.execute("admin", "primera-clave"), rejects("invalid_credentials"));
  await assert.rejects(login.execute("nadie", "segunda-clave"), rejects("invalid_credentials"));
});

test("el sexto intento con el mismo usuario se rechaza hasta que pasa la ventana", async () => {
  let now = 0;
  const accounts = new InMemoryAccounts();
  await new SetPassword(accounts, hasher).execute("admin", "clave-correcta");
  const login = new Login(accounts, hasher, tokens, new FixedWindowLimiter({ ...loginAttemptLimit, now: () => now }));
  // Simultáneos y con otra combinación de mayúsculas: comparten el cupo.
  const attempts = await Promise.allSettled(
    ["admin", "Admin", "ADMIN", "admin", "aDmin", "admin", "Admin"].map((user) => login.execute(user, "incorrecta")),
  );
  const codes = attempts.map((attempt) => attempt.status === "rejected" && attempt.reason.code);
  assert.deepEqual(codes, [...Array(5).fill("invalid_credentials"), ...Array(2).fill("too_many_attempts")]);
  await assert.rejects(
    login.execute("admin", "clave-correcta"),
    (error) => rejects("too_many_attempts")(error) && (error as DomainError).retryAfterSeconds === 900,
  );
  now = loginAttemptLimit.windowMs;
  assert.equal((await login.execute("admin", "clave-correcta")).user.user, "admin");
});

test("entrar bien reinicia la cuenta de intentos", async () => {
  const accounts = new InMemoryAccounts();
  await new SetPassword(accounts, hasher).execute("admin", "clave-correcta");
  const login = new Login(accounts, hasher, tokens, new FixedWindowLimiter(loginAttemptLimit));
  for (let round = 0; round < 2; round++) {
    for (let failure = 0; failure < 4; failure++) {
      await assert.rejects(login.execute("admin", "incorrecta"), rejects("invalid_credentials"));
    }
    await login.execute("admin", "clave-correcta");
  }
});

test("un usuario inexistente cuesta un scrypt y tiene el mismo límite que uno real", async () => {
  const accounts = new InMemoryAccounts();
  await accounts.saveCredentials("admin", "hash");
  let scrypts = 0;
  const countingHasher = {
    hash: async () => `${++scrypts}`,
    verify: async () => ++scrypts < 0,
  };
  const login = new Login(accounts, countingHasher, tokens, new FixedWindowLimiter(loginAttemptLimit));
  for (const user of ["admin", "nadie"]) {
    scrypts = 0;
    for (let attempt = 0; attempt < 5; attempt++) {
      await assert.rejects(login.execute(user, "x"), rejects("invalid_credentials"));
    }
    await assert.rejects(login.execute(user, "x"), rejects("too_many_attempts"));
    assert.equal(scrypts, 5, `${user}: el intento bloqueado no gasta CPU`);
  }
});

test("un nombre más largo que la columna se rechaza sin contar ni gastar scrypt", async () => {
  const unused = () => assert.fail("no tiene que llegar hasta acá");
  const login = new Login(
    { findByName: unused, saveCredentials: unused },
    { hash: unused, verify: unused },
    tokens,
    { hit: unused, reset: unused },
  );
  await assert.rejects(login.execute("a".repeat(46), "x"), rejects("invalid_credentials"));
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
