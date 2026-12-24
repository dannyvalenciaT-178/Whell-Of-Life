"use server";

import { sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { withUser } from "@/db/client";
import { ROLES } from "@/db/schema";
import { getAccount } from "@/features/auth/account";
import { issuePasswordLink } from "@/features/auth/password-link";
import { findPersonError, fullName, readPerson } from "@/features/auth/person";
import { attempt, failure, type ActionResult } from "@/lib/action-result";

const statusSchema = z.object({
  userId: z.uuid(),
  status: z.enum(["active", "rejected", "suspended"]),
});

const roleSchema = z.object({ userId: z.uuid(), role: z.enum(ROLES) });

const accountSchema = z.object({
  name: z.string(),
  paternalSurname: z.string(),
  maternalSurname: z.string(),
  nationalId: z.string(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  role: z.enum(ROLES),
});

export type CreatedAccount = { person: string; link: string | null };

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
    await withUser(admin.id, (tx) =>
      tx.execute(sql`select app.set_account_status(${userId}, ${status})`),
    );
    return undefined;
  });
  if (!result.ok) return result;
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

export async function createAccount(
  input: z.input<typeof accountSchema>,
): Promise<ActionResult<CreatedAccount>> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues.some(({ path }) => path[0] === "email") ? "email" : "invalid");
  }
  const { email, role } = parsed.data;
  const person = readPerson((field) => parsed.data[field]);
  const problem = findPersonError(person);
  if (problem) return failure(problem);
  const admin = await getAdmin();
  if (!admin) return failure("not_allowed");

  const result = await attempt(async () => {
    const { rows } = await withUser(admin.id, (tx) =>
      tx.execute<{ id: string }>(sql`
        select app.create_account(
          ${person.name}, ${person.paternalSurname || null}, ${person.maternalSurname || null},
          ${person.nationalId}, ${email}, ${role}
        ) as id
      `),
    );
    return rows[0].id;
  });
  if (!result.ok) return result;

  const link = await attempt(() => issuePasswordLink(result.data));
  return { ok: true, data: { person: fullName(person), link: link.ok ? link.data : null } };
}

export async function createPasswordLink(userId: string): Promise<ActionResult<string>> {
  const parsed = z.uuid().safeParse(userId);
  if (!parsed.success) return failure("invalid");
  if (!(await getAdmin())) return failure("not_allowed");
  const result = await attempt(() => issuePasswordLink(parsed.data));
  if (!result.ok) return result;
  return result.data ? { ok: true, data: result.data } : failure("account_not_found");
}
