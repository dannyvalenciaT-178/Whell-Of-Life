"use server";

import { sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { withUser } from "@/db/client";
import { ROLES } from "@/db/schema";
import { getAccount } from "@/features/auth/account";
import { t } from "@/i18n";
import { attempt, failure, type ActionResult } from "@/lib/action-result";
import { serverEnv } from "@/lib/env";
import { sendMail } from "@/lib/mail";

const statusSchema = z.object({
  userId: z.uuid(),
  status: z.enum(["active", "rejected", "suspended"]),
});

const roleSchema = z.object({ userId: z.uuid(), role: z.enum(ROLES) });

async function getAdmin() {
  const account = await getAccount();
  return account?.isAdmin && account.status === "active" ? account : null;
}

export async function setAccountStatus(
  input: z.input<typeof statusSchema>,
): Promise<ActionResult> {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return failure("invalid");
  const admin = await getAdmin();
  if (!admin) return failure("not_allowed");

  const { userId, status } = parsed.data;
  const result = await attempt(async () => {
    const { rows } = await withUser(admin.id, (tx) =>
      tx.execute<{ email: string; first_names: string; previous_status: string }>(
        sql`select * from app.set_account_status(${userId}, ${status})`,
      ),
    );
    return rows[0];
  });
  if (!result.ok) return result;

  const { email, first_names: name, previous_status: previous } = result.data;
  if (previous === "pending" && status === "active") {
    after(() =>
      sendMail({
        to: email,
        ...t.mail.approved,
        greeting: t.mail.greeting(name),
        action: { label: t.mail.approved.action, url: `${serverEnv().APP_URL}/ruedas` },
      }),
    );
  }
  refresh();
  return { ok: true, data: undefined };
}

export async function setAccountRole(input: z.input<typeof roleSchema>): Promise<ActionResult> {
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return failure("invalid");
  const admin = await getAdmin();
  if (!admin) return failure("not_allowed");

  const { userId, role } = parsed.data;
  const result = await attempt(async () => {
    await withUser(admin.id, (tx) =>
      tx.execute(sql`select app.set_account_role(${userId}, ${role})`),
    );
    return undefined;
  });
  if (result.ok) refresh();
  return result;
}
