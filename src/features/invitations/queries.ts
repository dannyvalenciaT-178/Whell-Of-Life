import "server-only";
import { desc, eq, isNull } from "drizzle-orm";
import { withUser } from "@/db/client";
import { invitations } from "@/db/schema";

export type ListedInvitation = {
  id: string;
  email: string | null;
  maxUses: number;
  usedCount: number;
  createdAt: Date;
  expiresAt: Date;
  state: "valid" | "expired" | "revoked" | "used_up";
};

export async function listInvitations(
  userId: string,
  teamId: string | null,
): Promise<ListedInvitation[]> {
  const rows = await withUser(userId, (tx) =>
    tx
      .select({
        id: invitations.id,
        email: invitations.email,
        maxUses: invitations.maxUses,
        usedCount: invitations.usedCount,
        createdAt: invitations.createdAt,
        expiresAt: invitations.expiresAt,
        revokedAt: invitations.revokedAt,
      })
      .from(invitations)
      .where(teamId ? eq(invitations.teamId, teamId) : isNull(invitations.teamId))
      .orderBy(desc(invitations.createdAt))
      .limit(50),
  );
  const now = new Date();
  return rows.map(({ revokedAt, ...row }) => ({
    ...row,
    state: revokedAt
      ? "revoked"
      : row.expiresAt <= now
        ? "expired"
        : row.usedCount >= row.maxUses
          ? "used_up"
          : "valid",
  }));
}
