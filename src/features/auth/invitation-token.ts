import "server-only";
import { createHash, randomBytes } from "node:crypto";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function createToken(): string {
  return randomBytes(32).toString("base64url");
}

export function parseToken(value: unknown): string | null {
  return typeof value === "string" && TOKEN.test(value) ? value : null;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
