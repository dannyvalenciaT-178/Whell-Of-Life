"use server";

import { sql } from "drizzle-orm";
import { withUser } from "@/db/client";
import { attempt, failure, type ActionResult } from "@/lib/action-result";
import { getAccount } from "./account";
import { hashToken, parseToken } from "./invitation-token";

export async function redeemInvitation(value: string): Promise<ActionResult> {
  const token = parseToken(value);
  if (!token) return failure("invitation_unknown");
  const account = await getAccount();
  if (!account) return failure("signed_out");
  return attempt(async () => {
    await withUser(account.id, (tx) =>
      tx.execute(sql`select app.redeem_invitation(${hashToken(token)})`),
    );
    return undefined;
  });
}
