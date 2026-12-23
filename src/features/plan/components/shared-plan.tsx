import { ProgressBar } from "@/components/ui/progress-bar";
import { AreaIcon } from "@/components/wheel/area-icon";
import type { Area } from "@/features/wheel/types";
import { t } from "@/i18n";
import { formatDay } from "@/i18n/dates";
import { describeDates, describeGoal } from "../goal-text";
import type { Activity, GoalDetail } from "../types";
import { GoalPeriods } from "./goal-periods";

type SharedPlanProps = {
  area: Area;
  plan: {
    vision: string | null;
    note: string | null;
    percent: number | null;
    activities: readonly Activity[];
  };
  today: string;
};

export function SharedPlan({ area, plan, today }: SharedPlanProps) {
  const text = t.teams.person;
  const notes = [
    { label: text.vision, value: plan.vision },
    { label: text.note, value: plan.note },
  ].filter(({ value }) => value);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <AreaIcon area={area} />
        <h3 className="text-lg font-semibold">{area.name}</h3>
      </div>
      {plan.percent !== null && (
        <ProgressBar
          label={t.plan.progressOf(area.name)}
          percent={plan.percent}
          color={area.color}
        />
      )}
      {notes.length > 0 && (
        <dl className="flex flex-col gap-3">
          {notes.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="whitespace-pre-line wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {plan.activities.length === 0 ? (
        <p className="text-sm text-muted">{text.noActivities}</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {plan.activities.map((activity) => (
            <SharedActivity
              key={activity.id}
              activity={activity}
              color={area.color}
              today={today}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

type SharedActivityProps = { activity: Activity; color: string; today: string };

function SharedActivity({ activity, color, today }: SharedActivityProps) {
  const text = t.plan.activities;
  const { dueDate, status } = activity;
  const isOverdue = status !== "done" && dueDate !== null && dueDate < today;
  return (
    <li className="flex flex-col gap-3 py-4">
      <div>
        <p className="font-medium wrap-anywhere">{activity.title}</p>
        <p className="text-sm text-muted">
          {text.statuses[status]}
          {dueDate && (
            <span className={isOverdue ? "font-medium text-danger" : undefined}>
              {" · "}
              {(isOverdue ? text.overdue : text.dueOn)(formatDay(dueDate))}
            </span>
          )}
        </p>
      </div>
      {activity.goals.length > 0 && (
        <ul className="flex flex-col gap-4 border-l-2 border-line pl-4">
          {activity.goals.map((goal) => (
            <SharedGoal key={goal.id} goal={goal} color={color} today={today} />
          ))}
        </ul>
      )}
    </li>
  );
}

type SharedGoalProps = { goal: GoalDetail; color: string; today: string };

function SharedGoal({ goal, color, today }: SharedGoalProps) {
  return (
    <li className="flex flex-col gap-2">
      <div>
        <p className="wrap-anywhere">{goal.title}</p>
        <p className="text-sm text-muted wrap-anywhere">
          {[describeGoal(goal, today), describeDates(goal, today)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <ProgressBar label={t.plan.progressOf(goal.title)} percent={goal.percent} color={color} />
      {goal.periods.length > 1 && <GoalPeriods goal={goal} color={color} />}
      {goal.entries.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">
            {t.plan.logs.recent(goal.entries.length)}
            <span className="sr-only">: {goal.title}</span>
          </summary>
          <ul className="flex flex-col gap-1 text-sm">
            {goal.entries.map((entry) => (
              <li key={entry.id} className="wrap-anywhere">
                <span className="font-medium">{t.plan.logs.entry(entry.value, goal.unit)}</span>
                <span className="text-muted">
                  {" · "}
                  {[formatDay(entry.loggedOn), entry.note].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}
