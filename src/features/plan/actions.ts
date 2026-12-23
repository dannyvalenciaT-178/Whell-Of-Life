"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { withUser, type Transaction } from "@/db/client";
import {
  activities,
  ACTIVITY_STATUSES,
  areaPlans,
  CADENCES,
  goals,
  progressLogs,
} from "@/db/schema";
import { getAccount } from "@/features/auth/account";
import { AREAS } from "@/features/wheel/areas";
import type { t } from "@/i18n";
import { attempt, failure, type ActionResult } from "@/lib/action-result";
import { PLAN_LIMITS } from "./limits";

const areaId = z.enum(AREAS.map((area) => area.id));
const line = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);
const optionalDate = z.union([z.literal("").transform(() => null), z.iso.date()]);
const amount = z.number().multipleOf(0.01).min(-PLAN_LIMITS.amount).max(PLAN_LIMITS.amount);

const visionSchema = z.object({
  areaId,
  vision: optionalText(PLAN_LIMITS.vision),
  note: optionalText(PLAN_LIMITS.note),
});

const activityFields = { title: line(PLAN_LIMITS.title), dueDate: optionalDate };
const newActivitySchema = z.object({ areaId, ...activityFields });
const activitySchema = z.object({ id: z.uuid(), ...activityFields });
const statusSchema = z.object({ id: z.uuid(), status: z.enum(ACTIVITY_STATUSES) });

const goalFields = {
  title: line(PLAN_LIMITS.title),
  unit: line(PLAN_LIMITS.unit),
  startValue: amount.nullable(),
  targetValue: amount,
  cadence: z.enum(CADENCES),
  startDate: z.iso.date(),
  endDate: optionalDate,
};
const newGoalSchema = z.object({ activityId: z.uuid(), ...goalFields });
const goalSchema = z.object({ id: z.uuid(), ...goalFields });

const progressSchema = z.object({
  id: z.uuid(),
  goalId: z.uuid(),
  value: amount,
  loggedOn: z.iso.date(),
  note: optionalText(PLAN_LIMITS.entryNote),
});

type ErrorKey = keyof typeof t.errors;

async function change<S extends z.ZodType>(
  schema: S,
  input: unknown,
  run: (tx: Transaction, data: z.output<S>, userId: string) => Promise<{ rowCount: number | null }>,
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

export async function saveVision(input: z.input<typeof visionSchema>): Promise<ActionResult> {
  return change(visionSchema, input, async (tx, { areaId, vision, note }, userId) => {
    await tx.execute(sql`select app.open_plan(${areaId})`);
    return tx
      .update(areaPlans)
      .set({ vision, note })
      .where(
        and(
          eq(areaPlans.userId, userId),
          eq(areaPlans.areaId, areaId),
          isNull(areaPlans.archivedAt),
        ),
      );
  });
}

export async function closePlan(id: string): Promise<ActionResult> {
  return change(z.uuid(), id, (tx, planId) =>
    tx
      .update(areaPlans)
      .set({ archivedAt: new Date() })
      .where(and(eq(areaPlans.id, planId), isNull(areaPlans.archivedAt))),
  );
}

export async function deletePlan(id: string): Promise<ActionResult> {
  return change(z.uuid(), id, (tx, planId) =>
    tx.delete(areaPlans).where(eq(areaPlans.id, planId)),
  );
}

export async function addActivity(
  input: z.input<typeof newActivitySchema>,
): Promise<ActionResult> {
  return change(newActivitySchema, input, (tx, { areaId, title, dueDate }) =>
    tx.execute(sql`select app.add_activity(${areaId}, ${title}, ${dueDate})`),
  );
}

export async function updateActivity(
  input: z.input<typeof activitySchema>,
): Promise<ActionResult> {
  return change(activitySchema, input, (tx, { id, title, dueDate }) =>
    tx.update(activities).set({ title, dueDate }).where(eq(activities.id, id)),
  );
}

export async function setActivityStatus(
  input: z.input<typeof statusSchema>,
): Promise<ActionResult> {
  return change(statusSchema, input, (tx, { id, status }) =>
    tx.update(activities).set({ status }).where(eq(activities.id, id)),
  );
}

export async function deleteActivity(id: string): Promise<ActionResult> {
  return change(z.uuid(), id, (tx, activityId) =>
    tx.delete(activities).where(eq(activities.id, activityId)),
  );
}

type GoalValues = Omit<z.output<typeof newGoalSchema>, "activityId">;

function findGoalError(goal: GoalValues): ErrorKey | null {
  if (goal.endDate !== null && goal.endDate < goal.startDate) return "goal_dates";
  if (goal.startValue === null) return goal.targetValue > 0 ? null : "goal_target";
  return goal.startValue === goal.targetValue ? "goal_values" : null;
}

const cadenceOf = ({ startValue, cadence }: GoalValues) => (startValue === null ? cadence : "once");

export async function addGoal(input: z.input<typeof newGoalSchema>): Promise<ActionResult> {
  return change(
    newGoalSchema,
    input,
    (tx, goal) =>
      tx.execute(sql`
        insert into app.goals (activity_id, title, metric_unit, tracking_mode, start_value,
          target_value, cadence, start_date, end_date)
        select a.id, ${goal.title}, ${goal.unit}, ${goal.startValue === null ? "sum" : "latest"},
          ${goal.startValue}, ${goal.targetValue}, ${cadenceOf(goal)}, ${goal.startDate}::date,
          ${goal.endDate}::date
        from app.activities a where a.id = ${goal.activityId}
      `),
    findGoalError,
  );
}

export async function updateGoal(input: z.input<typeof goalSchema>): Promise<ActionResult> {
  return change(
    goalSchema,
    input,
    (tx, goal) =>
      tx
        .update(goals)
        .set({
          title: goal.title,
          unit: goal.unit,
          startValue: goal.startValue,
          targetValue: goal.targetValue,
          cadence: cadenceOf(goal),
          endDate: goal.endDate,
        })
        .where(eq(goals.id, goal.id)),
    findGoalError,
  );
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  return change(z.uuid(), id, (tx, goalId) => tx.delete(goals).where(eq(goals.id, goalId)));
}

export async function logProgress(input: z.input<typeof progressSchema>): Promise<ActionResult> {
  return change(progressSchema, input, (tx, { id, goalId, value, loggedOn, note }) =>
    tx.execute(sql`select app.log_progress(${id}, ${goalId}, ${value}, ${loggedOn}, ${note})`),
  );
}

export async function deleteProgress(id: string): Promise<ActionResult> {
  return change(z.uuid(), id, (tx, entryId) =>
    tx.delete(progressLogs).where(eq(progressLogs.id, entryId)),
  );
}
