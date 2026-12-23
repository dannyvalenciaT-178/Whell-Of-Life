import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";
import { withUser, type Transaction } from "@/db/client";
import {
  activities,
  areaPlans,
  goalProgress,
  goals,
  planProgress,
  wheelScores,
} from "@/db/schema";
import type {
  Activity,
  GoalPeriod,
  OpenGoal,
  PlanSummary,
  ProgressEntry,
} from "./types";

const RECENT_PERIODS = 6;
const RECENT_ENTRIES = 5;
const CLOSED_LIMIT = 10;
const OPEN_GOALS_LIMIT = 30;

const goalColumns = {
  id: goals.id,
  title: goals.title,
  unit: goals.unit,
  mode: goals.mode,
  startValue: goals.startValue,
  targetValue: goals.targetValue,
  cadence: goals.cadence,
  startDate: goals.startDate,
  endDate: goals.endDate,
  currentValue: goalProgress.currentValue,
  percent: goalProgress.percent,
};

const openPlanOf = (userId: string) =>
  and(eq(areaPlans.userId, userId), isNull(areaPlans.archivedAt));

export async function getPlanOverview(
  userId: string,
  today: string,
): Promise<{ plans: PlanSummary[]; openGoals: OpenGoal[] }> {
  return withUser(userId, async (tx) => {
    const plans = await tx
      .select({
        areaId: areaPlans.areaId,
        activities: sql<number>`coalesce(${planProgress.activities}, 0)`,
        percent: planProgress.percent,
      })
      .from(areaPlans)
      .leftJoin(planProgress, eq(planProgress.areaPlanId, areaPlans.id))
      .where(openPlanOf(userId));

    const openGoals = await tx
      .select({ ...goalColumns, areaId: areaPlans.areaId, activityTitle: activities.title })
      .from(goals)
      .innerJoin(goalProgress, eq(goalProgress.goalId, goals.id))
      .innerJoin(activities, eq(activities.id, goals.activityId))
      .innerJoin(areaPlans, eq(areaPlans.id, activities.areaPlanId))
      .where(
        and(
          openPlanOf(userId),
          ne(activities.status, "done"),
          lte(goals.startDate, today),
          or(isNull(goals.endDate), gte(goals.endDate, today)),
        ),
      )
      .orderBy(asc(areaPlans.createdAt), asc(activities.position), asc(goals.createdAt))
      .limit(OPEN_GOALS_LIMIT);
    return { plans, openGoals };
  });
}

export function groupBy<T, K>(rows: readonly T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

export async function readActivities(
  tx: Transaction,
  planIds: readonly string[],
): Promise<Map<string, Activity[]>> {
  if (planIds.length === 0) return new Map();
  const ofPlans = inArray(activities.areaPlanId, [...planIds]);
  const rows = await tx
    .select({
      id: activities.id,
      planId: activities.areaPlanId,
      title: activities.title,
      dueDate: activities.dueDate,
      status: activities.status,
    })
    .from(activities)
    .where(ofPlans)
    .orderBy(asc(activities.position));
  if (rows.length === 0) return new Map();

  const goalRows = await tx
    .select({ ...goalColumns, activityId: goals.activityId })
    .from(goals)
    .innerJoin(goalProgress, eq(goalProgress.goalId, goals.id))
    .innerJoin(activities, eq(activities.id, goals.activityId))
    .where(ofPlans)
    .orderBy(asc(goals.createdAt), asc(goals.id));

  const planGoals = sql`
    app.goals g join app.activities a on a.id = g.activity_id
      and ${inArray(sql`a.area_plan_id`, [...planIds])}
  `;
  const { rows: periods } = await tx.execute<GoalPeriod & { goalId: string }>(sql`
    select g.id as "goalId", p.starts_on as "startsOn", p.value::float8 as value, p.percent
    from ${planGoals} cross join lateral app.goal_periods(g.id, ${RECENT_PERIODS}) p
    order by p.starts_on
  `);
  const { rows: entries } = await tx.execute<ProgressEntry & { goalId: string }>(sql`
    select g.id as "goalId", l.id, l.value::float8 as value, l.logged_on as "loggedOn", l.note
    from ${planGoals} cross join lateral (
      select * from app.progress_logs
      where goal_id = g.id
      order by logged_on desc, created_at desc
      limit ${RECENT_ENTRIES}
    ) l
    order by l.logged_on desc, l.created_at desc
  `);

  const goalsOf = groupBy(goalRows, (row) => row.activityId);
  const periodsOf = groupBy(periods, (row) => row.goalId);
  const entriesOf = groupBy(entries, (row) => row.goalId);
  const detailed = rows.map((activity) => ({
    ...activity,
    goals: (goalsOf.get(activity.id) ?? []).map((goal) => ({
      ...goal,
      periods: periodsOf.get(goal.id) ?? [],
      entries: entriesOf.get(goal.id) ?? [],
    })),
  }));
  return groupBy(detailed, (activity) => activity.planId);
}

export async function getAreaPlan(userId: string, areaId: string) {
  return withUser(userId, async (tx) => {
    const [plan] = await tx
      .select({
        id: areaPlans.id,
        vision: areaPlans.vision,
        note: areaPlans.note,
        visibility: areaPlans.visibility,
        initialScore: wheelScores.current,
        percent: planProgress.percent,
      })
      .from(areaPlans)
      .leftJoin(
        wheelScores,
        and(eq(wheelScores.wheelId, areaPlans.sourceWheelId), eq(wheelScores.areaId, areaId)),
      )
      .leftJoin(planProgress, eq(planProgress.areaPlanId, areaPlans.id))
      .where(and(openPlanOf(userId), eq(areaPlans.areaId, areaId)));
    if (!plan) return null;
    const activitiesOf = await readActivities(tx, [plan.id]);
    return { ...plan, activities: activitiesOf.get(plan.id) ?? [] };
  });
}

export async function listClosedPlans(userId: string, areaId: string) {
  return withUser(userId, async (tx) => {
    const plans = await tx
      .select({
        id: areaPlans.id,
        vision: areaPlans.vision,
        createdAt: areaPlans.createdAt,
        archivedAt: areaPlans.archivedAt,
      })
      .from(areaPlans)
      .where(
        and(
          eq(areaPlans.userId, userId),
          eq(areaPlans.areaId, areaId),
          isNotNull(areaPlans.archivedAt),
        ),
      )
      .orderBy(desc(areaPlans.archivedAt))
      .limit(CLOSED_LIMIT);
    if (plans.length === 0) return [];
    const rows = await tx
      .select({
        id: activities.id,
        planId: activities.areaPlanId,
        title: activities.title,
        status: activities.status,
      })
      .from(activities)
      .where(
        inArray(
          activities.areaPlanId,
          plans.map((plan) => plan.id),
        ),
      )
      .orderBy(asc(activities.position));
    const activitiesOf = groupBy(rows, (row) => row.planId);
    return plans.map((plan) => ({
      ...plan,
      archivedAt: plan.archivedAt!,
      activities: activitiesOf.get(plan.id) ?? [],
    }));
  });
}
