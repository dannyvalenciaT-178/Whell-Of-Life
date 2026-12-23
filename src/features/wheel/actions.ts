"use server";

import { and, eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { withUser } from "@/db/client";
import { wheels } from "@/db/schema";
import { getAccount } from "@/features/auth/account";
import { attempt, failure, type ActionResult } from "@/lib/action-result";
import { AREAS } from "./areas";
import { MAX_SCORE } from "./types";

const score = z.int().min(0).max(MAX_SCORE).nullable();
const scoresSchema = z.partialRecord(
  z.enum(AREAS.map((area) => area.id)),
  z.object({ current: score, desired: score, goal: score }),
);
const updatedAtSchema = z.int().min(0).max(8.64e15);

const draftSchema = z.object({ scores: scoresSchema, updatedAt: updatedAtSchema });
const wheelSchema = draftSchema.extend({ id: z.uuid() });

function toRows(scores: z.output<typeof scoresSchema>): string {
  return JSON.stringify(
    Object.entries(scores).map(([areaId, values]) => ({ areaId, ...values })),
  );
}

export async function syncDraft(input: z.input<typeof draftSchema>): Promise<ActionResult> {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return failure("invalid");
  const account = await getAccount();
  if (!account) return failure("signed_out");

  const { scores, updatedAt } = parsed.data;
  return attempt(async () => {
    await withUser(account.id, (tx) =>
      tx.execute(
        sql`select app.save_draft(${toRows(scores)}::jsonb, ${new Date(updatedAt).toISOString()})`,
      ),
    );
    return undefined;
  });
}

export async function saveWheel(input: z.input<typeof wheelSchema>): Promise<ActionResult> {
  const parsed = wheelSchema.safeParse(input);
  if (!parsed.success) return failure("invalid");
  const account = await getAccount();
  if (!account) return failure("signed_out");

  const { id, scores, updatedAt } = parsed.data;
  return attempt(async () => {
    await withUser(account.id, (tx) =>
      tx.execute(sql`
        select app.save_wheel(
          ${id}, ${toRows(scores)}::jsonb, ${new Date(updatedAt).toISOString()}, true
        )
      `),
    );
    return undefined;
  });
}

export async function saveDeviceWheel(input: z.input<typeof wheelSchema>): Promise<ActionResult> {
  const parsed = wheelSchema.safeParse(input);
  if (!parsed.success) return failure("invalid");
  const account = await getAccount();
  if (!account) return failure("signed_out");

  const { id, scores, updatedAt } = parsed.data;
  const rows = toRows(scores);
  return attempt(async () => {
    await withUser(account.id, (tx) =>
      tx.execute(
        account.status === "active"
          ? sql`select app.save_wheel(
              ${id}, ${rows}::jsonb, ${new Date(updatedAt).toISOString()}, false
            )`
          : sql`select app.save_initial_wheel(${rows}::jsonb)`,
      ),
    );
    return undefined;
  });
}

export async function refreshWheels(): Promise<void> {
  refresh();
}

export async function deleteWheel(id: string): Promise<ActionResult> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return failure("invalid");
  const account = await getAccount();
  if (!account) return failure("signed_out");

  return attempt(async () => {
    await withUser(account.id, (tx) =>
      tx
        .delete(wheels)
        .where(
          and(
            eq(wheels.id, parsed.data),
            eq(wheels.userId, account.id),
            eq(wheels.status, "saved"),
          ),
        ),
    );
    return undefined;
  });
}
