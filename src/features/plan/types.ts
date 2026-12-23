import type { ActivityStatus, Cadence, TrackingMode } from "@/db/schema";

export const MAX_ACTIVITIES = 3;

export type Goal = {
  id: string;
  title: string;
  unit: string;
  mode: TrackingMode;
  startValue: number | null;
  targetValue: number;
  cadence: Cadence;
  startDate: string;
  endDate: string | null;
  currentValue: number;
  percent: number;
};

export type GoalPeriod = { startsOn: string; value: number; percent: number };

export type ProgressEntry = { id: string; value: number; loggedOn: string; note: string | null };

export type GoalDetail = Goal & { periods: GoalPeriod[]; entries: ProgressEntry[] };

export type Activity = {
  id: string;
  title: string;
  dueDate: string | null;
  status: ActivityStatus;
  goals: GoalDetail[];
};

export type OpenGoal = Goal & { areaId: string; activityTitle: string };

export type PlanSummary = { areaId: string; activities: number; percent: number | null };
