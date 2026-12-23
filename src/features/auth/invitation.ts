import "server-only";
import { sql } from "drizzle-orm";
import { withVisitor } from "@/db/client";
import { hashToken } from "./invitation-token";

export type InvitationState = "valid" | "expired" | "revoked" | "used_up" | "unknown";

export async function getInvitationState(token: string): Promise<InvitationState> {
  const { rows } = await withVisitor((tx) =>
    tx.execute<{ state: InvitationState }>(
      sql`select app.invitation_state(${hashToken(token)}) as state`,
    ),
  );
  return rows[0].state;
}
