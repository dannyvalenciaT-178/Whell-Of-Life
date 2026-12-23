"use client";

import { ProgressBar } from "@/components/ui/progress-bar";
import { Reveal } from "@/components/ui/reveal";
import { t } from "@/i18n";
import { formatDay } from "@/i18n/dates";
import { deleteGoal, deleteProgress, updateGoal } from "../actions";
import { describeDates, describeGoal, goalPhase, periodLabel } from "../goal-text";
import type { GoalDetail } from "../types";
import { ConfirmButton } from "./confirm-button";
import { GoalForm } from "./goal-form";
import { LogProgress } from "./log-progress";
import { RemoveEntry } from "./remove-entry";

type GoalItemProps = { goal: GoalDetail; color: string; today: string; canLog: boolean };

export function GoalItem({ goal, color, today, canLog }: GoalItemProps) {
  const text = t.plan.goals;
  const dates = describeDates(goal, today);

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div>
        <p className="font-medium wrap-anywhere">{goal.title}</p>
        <p className="text-sm text-muted wrap-anywhere">
          {[describeGoal(goal, today), dates].filter(Boolean).join(" · ")}
        </p>
      </div>
      <ProgressBar label={t.plan.progressOf(goal.title)} percent={goal.percent} color={color} />
      {goal.periods.length > 1 && <Periods goal={goal} color={color} />}
      {canLog && goalPhase(goal, today) !== "upcoming" && <LogProgress goal={goal} />}
      <details>
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">
          {text.more}
          <span className="sr-only">: {goal.title}</span>
        </summary>
        {goal.entries.length > 0 && (
          <>
            <p className="mt-1 text-sm text-muted">{t.plan.logs.recent(goal.entries.length)}</p>
            <ul className="divide-y divide-line">
              {goal.entries.map((entry) => {
                const value = t.plan.logs.entry(entry.value, goal.unit);
                const day = formatDay(entry.loggedOn);
                return (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-1 text-sm">
                    <span className="min-w-0 wrap-anywhere">
                      <span className="font-medium">{value}</span>
                      <span className="text-muted">
                        {" · "}
                        {[day, entry.note].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <RemoveEntry
                      label={t.plan.logs.removeLabel(value, day)}
                      action={() => deleteProgress(entry.id)}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Reveal
            label={text.edit}
            accessibleLabel={text.editLabel(goal.title)}
            variant="ghost"
          >
            {(close) => (
              <div className="w-full">
                <GoalForm
                  goal={goal}
                  submit={(values) => updateGoal({ id: goal.id, ...values })}
                  onClose={close}
                />
              </div>
            )}
          </Reveal>
          <ConfirmButton
            label={text.remove}
            accessibleLabel={text.removeLabel(goal.title)}
            title={text.removeTitle}
            body={text.removeBody}
            confirmLabel={t.plan.confirmRemove}
            action={() => deleteGoal(goal.id)}
          />
        </div>
      </details>
    </li>
  );
}

function Periods({ goal, color }: { goal: GoalDetail; color: string }) {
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
