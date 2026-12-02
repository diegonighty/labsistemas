import { createHash, randomBytes } from "node:crypto";
import { passwordHash, verifyPassword } from "../database/tools/lib.mjs";
import { HttpError } from "./errors.js";
export { passwordHash, verifyPassword };
let active = 0;
async function limited<T>(work: () => Promise<T>): Promise<T> {
  if (active >= 2)
    throw new HttpError(
      503,
      "Hay verificaciones de acceso en curso. Inténtalo de nuevo.",
    );
  active++;
  try {
    return await work();
  } finally {
    active--;
  }
}
export interface Passwords {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}
export const passwords: Passwords = {
  hash: (password) => limited(() => passwordHash(password)),
  verify: (password, hash) => limited(() => verifyPassword(password, hash)),
};
export function sessionToken(): string {
  return randomBytes(32).toString("base64url");
}
export function tokenHash(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}
export function validToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}
