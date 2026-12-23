import { t } from "@/i18n";
import { periodLabel } from "../goal-text";
import type { GoalDetail } from "../types";

export function GoalPeriods({ goal, color }: { goal: GoalDetail; color: string }) {
  return (
    <ol aria-label={t.plan.goals.history(goal.title)} className="flex max-w-80 gap-2">
      {goal.periods.map((period) => (
        <li key={period.startsOn} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span
            aria-hidden="true"
            className="flex h-10 w-full max-w-6 items-end overflow-hidden rounded-sm"
            style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, white)` }}
          >
            <span
              className="w-full"
              style={{ height: `${period.percent}%`, backgroundColor: color }}
            />
          </span>
          <span className="text-xs text-muted">{periodLabel(goal.cadence, period.startsOn)}</span>
          <span className="text-xs whitespace-nowrap tabular-nums">
            {t.plan.percent(period.percent)}
          </span>
        </li>
      ))}
    </ol>
  );
}
