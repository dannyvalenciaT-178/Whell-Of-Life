import "server-only";
import { refresh } from "next/cache";
import type { z } from "zod";
import { withUser, type Transaction } from "@/db/client";
import type { t } from "@/i18n";
import { attempt, failure, type ActionResult } from "@/lib/action-result";
import { getAccount } from "./account";

export type ErrorKey = keyof typeof t.errors;

type Written = { rowCount: number | null };

export async function change<S extends z.ZodType>(
  schema: S,
  input: unknown,
  run: (tx: Transaction, data: z.output<S>, userId: string) => Promise<Written>,
  check?: (data: z.output<S>) => ErrorKey | null,
): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return failure("invalid");
  const problem = check?.(parsed.data);
  if (problem) return failure(problem);
  const account = await getAccount();
  if (!account) return failure("signed_out");
  if (account.status !== "active") return failure("not_allowed");

  const result = await attempt(() =>
    withUser(account.id, (tx) => run(tx, parsed.data, account.id)),
  );
  if (!result.ok) return result;
  refresh();
  return result.data.rowCount ? { ok: true, data: undefined } : failure("not_found");
}
