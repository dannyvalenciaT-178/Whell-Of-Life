import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { user, verification } from "@/db/schema";
import { serverEnv } from "@/lib/env";
import { newPasswordLink, passwordLinkIdentifier } from "./password-token";
import { PRIVACY_VERSION } from "./privacy";

export async function issuePasswordLink(userId: string): Promise<string | null> {
  const { url, identifier, expiresAt } = newPasswordLink(serverEnv().APP_URL);
  return getDatabase().transaction(async (tx) => {
    const [owner] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");
    if (!owner) return null;
    await tx.delete(verification).where(eq(verification.value, userId));
    await tx.insert(verification).values({ identifier, value: userId, expiresAt });
    return url;
  });
}

export async function findPasswordLinkOwner(token: unknown) {
  if (typeof token !== "string" || !token) return null;
  const [owner] = await getDatabase()
    .select({ email: user.email, privacyVersion: user.privacyVersion })
    .from(verification)
    .innerJoin(user, eq(sql`${user.id}::text`, verification.value))
    .where(
      and(
        eq(verification.identifier, passwordLinkIdentifier(token)),
        sql`${verification.expiresAt} > now()`,
      ),
    );
  return owner ?? null;
}

export async function recordPrivacyConsent(userId: string): Promise<void> {
  await getDatabase()
    .update(user)
    .set({ privacyVersion: PRIVACY_VERSION, privacyAcceptedAt: new Date() })
    .where(and(eq(user.id, userId), isNull(user.privacyVersion)));
}
