import type { Client } from "pg";
import { newPasswordLink } from "../../src/features/auth/password-token.ts";

export async function savePasswordLink(
  client: Client,
  userId: string,
  appUrl: string,
): Promise<string> {
  const { url, identifier, expiresAt } = newPasswordLink(appUrl);
  await client.query("delete from identity.verifications where value = $1", [userId]);
  await client.query(
    "insert into identity.verifications (identifier, value, expires_at) values ($1, $2, $3)",
    [identifier, userId, expiresAt],
  );
  return url;
}
