"use server";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { invitations } from "@/db/schema";
import { change } from "@/features/auth/change";
import { createToken, hashToken } from "@/features/auth/invitation-token";
import type { ActionResult } from "@/lib/action-result";
import { serverEnv } from "@/lib/env";
import { INVITATION_LIMITS } from "./limits";

const DAY_MS = 24 * 60 * 60 * 1000;

const invitationSchema = z.object({
  teamId: z.uuid().nullable(),
  email: z.union([z.literal(""), z.email().max(254)]),
  maxUses: z.int().min(1).max(INVITATION_LIMITS.uses),
  days: z.int().min(1).max(INVITATION_LIMITS.days),
});

export async function createInvitation(
  input: z.input<typeof invitationSchema>,
): Promise<ActionResult<string>> {
  const token = createToken();
  const result = await change(
    invitationSchema,
    input,
    (tx, { teamId, email, maxUses, days }, userId) =>
      tx.execute(sql`
        insert into app.invitations (created_by, team_id, email, token_hash, max_uses, expires_at)
        values (
          ${userId}, ${teamId}, ${email.toLowerCase() || null}, ${hashToken(token)}, ${maxUses},
          ${new Date(Date.now() + days * DAY_MS).toISOString()}
        )
      `),
  );
  return result.ok
    ? { ok: true, data: `${serverEnv().APP_URL}/invitacion/${token}` }
    : result;
}

export async function revokeInvitation(id: string): Promise<ActionResult> {
  return change(z.uuid(), id, (tx, invitationId) =>
    tx
      .update(invitations)
      .set({ revokedAt: new Date() })
      .where(eq(invitations.id, invitationId)),
  );
}
