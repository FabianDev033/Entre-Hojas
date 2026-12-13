import { createHmac, timingSafeEqual } from "node:crypto";
import { authErrors, type AdminUser } from "../domain/auth.js";
import type { SessionTokens } from "../application/ports.js";

const lifetimeSeconds = 60 * 60 * 8;

interface Payload {
  sub: string;
  user: string;
  iat: number;
  exp: number;
}

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Token con formato JWT HS256, firmado con JWT_SECRET y válido por 8 horas. */
export class HmacSessionTokens implements SessionTokens {
  /** El secreto se lee al usarlo: el proceso falla al firmar si no está configurado. */
  constructor(private readonly secret: () => string | undefined) {}

  issue(user: AdminUser) {
    const issuedAt = Math.floor(Date.now() / 1000);
    const payload: Payload = { sub: String(user.id), user: user.user, iat: issuedAt, exp: issuedAt + lifetimeSeconds };
    const content = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}`;
    return { token: `${content}.${this.sign(content)}`, maxAge: lifetimeSeconds * 1000 };
  }

  verify(token: string): AdminUser {
    const [header, payload, signature, ...extra] = token.split(".");
    if (!header || !payload || !signature || extra.length > 0) throw authErrors.invalidSession();
    const expected = Buffer.from(this.sign(`${header}.${payload}`));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      throw authErrors.invalidSession();
    }
    let data: Payload;
    try {
      data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Payload;
    } catch {
      throw authErrors.invalidSession();
    }
    if (!data.sub || !data.user || !Number.isInteger(data.exp) || data.exp <= Date.now() / 1000) {
      throw authErrors.invalidSession();
    }
    return { id: Number(data.sub), user: data.user };
  }

  private sign(content: string) {
    const secret = this.secret();
    if (!secret) throw new Error("JWT_SECRET must be configured");
    return createHmac("sha256", secret).update(content).digest("base64url");
  }
}
