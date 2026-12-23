import { WHEEL_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { t } from "@/i18n";
import { AREAS } from "../areas";
import { getScore, type WheelScores } from "../types";

type WheelSummaryProps = { scores: WheelScores; label: string; idPrefix: string };

export function WheelSummary({ scores, label, idPrefix }: WheelSummaryProps) {
  return (
    <div className="grid items-center gap-6 sm:grid-cols-2">
      <svg viewBox={WHEEL_VIEWBOX} role="img" aria-label={label}>
        <WheelGraphic areas={AREAS} scores={scores} idPrefix={idPrefix} />
      </svg>
      <dl className="flex flex-col text-sm">
        {AREAS.map((area) => {
          const score = getScore(scores, area.id, "current");
          const desired = getScore(scores, area.id, "desired");
          const goal = getScore(scores, area.id, "goal");
          const targets = [
            desired !== null && t.history.detail.desired(desired),
            goal !== null && t.history.detail.goal(goal),
          ].filter((part) => part !== false);
          return (
            <div
              key={area.id}
              className="flex justify-between gap-4 border-b border-line py-1.5 last:border-0"
            >
              <dt>{area.name}</dt>
              <dd className="text-right">
                <span className={score === null ? "text-muted" : "font-semibold"}>
                  {score === null ? t.wheel.unscored : t.wheel.scoreText(score)}
                </span>
                {targets.length > 0 && (
                  <span className="block text-muted">{t.history.detail.targets(targets)}</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
