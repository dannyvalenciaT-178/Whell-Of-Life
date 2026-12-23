import { ProgressBar } from "@/components/ui/progress-bar";
import { TextLink } from "@/components/ui/text-link";
import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import { describeGoal } from "../goal-text";
import type { OpenGoal } from "../types";
import { LogProgress } from "./log-progress";

export function QuickLog({ goals, today }: { goals: readonly OpenGoal[]; today: string }) {
  return (
    <ul className="divide-y divide-line">
      {goals.map((goal) => {
        const area = AREAS.find(({ id }) => id === goal.areaId)!;
        return (
          <li key={goal.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
            <div>
              <p className="font-medium wrap-anywhere">{goal.title}</p>
              <p className="text-sm text-muted wrap-anywhere">{describeGoal(goal, today)}</p>
            </div>
            <ProgressBar
              label={t.plan.progressOf(goal.title)}
              percent={goal.percent}
              color={area.color}
            />
            <div className="flex flex-wrap items-start justify-between gap-x-4">
              <LogProgress goal={goal} />
              <TextLink href={`/plan/${area.id}`} className="text-sm">
                {area.name}
              </TextLink>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
