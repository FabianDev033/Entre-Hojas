import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { PasswordHasher } from "../application/ports.js";

const scrypt = promisify(scryptCallback) as (password: string, salt: string, keyLength: number) => Promise<Buffer>;

/** Hash con formato `scrypt$<salt>$<hash hex>`, el que ya usa la base. */
export class ScryptPasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    return `scrypt$${salt}$${(await scrypt(password, salt, 64)).toString("hex")}`;
  }

  async verify(password: string, stored: string): Promise<boolean> {
    const [algorithm, salt, expectedHash] = stored.split("$");
    if (algorithm !== "scrypt" || !salt || !expectedHash) return false;
    const expected = Buffer.from(expectedHash, "hex");
    if (expected.length === 0) return false;
    const actual = await scrypt(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
