"use client";

import { ProgressBar } from "@/components/ui/progress-bar";
import { Reveal } from "@/components/ui/reveal";
import { t } from "@/i18n";
import { formatDay } from "@/i18n/dates";
import { deleteGoal, deleteProgress, updateGoal } from "../actions";
import { describeDates, describeGoal, goalPhase } from "../goal-text";
import type { GoalDetail } from "../types";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { GoalForm } from "./goal-form";
import { GoalPeriods } from "./goal-periods";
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
      {goal.periods.length > 1 && <GoalPeriods goal={goal} color={color} />}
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
            confirmLabel={t.form.remove}
            action={() => deleteGoal(goal.id)}
          />
        </div>
      </details>
    </li>
  );
}
