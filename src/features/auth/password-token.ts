import { createHash, randomBytes } from "node:crypto";

export const PASSWORD_LINK_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export function passwordLinkIdentifier(token: string): string {
  return createHash("sha256").update(`reset-password:${token}`).digest("base64url");
}

export function newPasswordLink(appUrl: string) {
  const token = randomBytes(32).toString("base64url");
  return {
    url: `${appUrl}/restablecer?token=${token}`,
    identifier: passwordLinkIdentifier(token),
    expiresAt: new Date(Date.now() + PASSWORD_LINK_DAYS * DAY_MS),
  };
}
