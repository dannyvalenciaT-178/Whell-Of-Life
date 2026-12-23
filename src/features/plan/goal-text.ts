import { t } from "@/i18n";
import { formatDay, formatDayAndMonth, formatMonth } from "@/i18n/dates";
import type { Cadence } from "@/db/schema";
import type { Goal } from "./types";

export type GoalPhase = "upcoming" | "open" | "ended";

export function goalPhase(goal: Pick<Goal, "startDate" | "endDate">, today: string): GoalPhase {
  if (goal.startDate > today) return "upcoming";
  if (goal.endDate !== null && goal.endDate < today) return "ended";
  return "open";
}

export function describeGoal(goal: Goal, today: string): string {
  const text = t.plan.goals;
  if (goal.mode === "latest") {
    const range = text.range(goal.startValue ?? 0, goal.targetValue, goal.unit);
    return `${text.reached(goal.currentValue, goal.unit)}, ${range}`;
  }
  const periods = goalPhase(goal, today) === "ended" ? text.lastPeriod : text.period;
  return [text.total(goal.currentValue, goal.targetValue, goal.unit), periods[goal.cadence]]
    .filter(Boolean)
    .join(" ");
}

export function describeDates(goal: Goal, today: string): string | null {
  const text = t.plan.goals;
  switch (goalPhase(goal, today)) {
    case "upcoming":
      return text.startsOn(formatDay(goal.startDate));
    case "ended":
      return text.endedOn(formatDay(goal.endDate!));
    case "open":
      return goal.endDate && text.endsOn(formatDay(goal.endDate));
  }
}

export function periodLabel(cadence: Cadence, startsOn: string): string {
  return cadence === "monthly" ? formatMonth(startsOn) : formatDayAndMonth(startsOn);
}
