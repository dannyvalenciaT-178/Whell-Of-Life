"use client";

import { AreaIcon } from "@/components/wheel/area-icon";
import { AreaName } from "@/components/wheel/area-name";
import { ScoreScale } from "@/components/wheel/score-scale";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { getScore, type Area, type Layer, type WheelScores } from "../types";

type AreaListProps = {
  areas: readonly Area[];
  scores: WheelScores;
  layer: Layer;
  selectedAreaId: string;
  disabled: boolean;
  onScore: (areaId: string, score: number) => void;
  onSelect: (areaId: string) => void;
};

export function AreaList({
  areas,
  scores,
  layer,
  selectedAreaId,
  disabled,
  onScore,
  onSelect,
}: AreaListProps) {
  return (
    <section aria-label={t.wheel.listTitle}>
      <ul className="flex flex-col gap-1">
        {areas.map((area) => {
          const score = getScore(scores, area.id, layer);
          return (
            <li
              key={area.id}
              className={cn(
                "rounded-lg px-2 py-2.5 sm:px-3",
                area.id === selectedAreaId && "bg-sunken",
              )}
            >
              <div className="flex items-center gap-3">
                <AreaIcon area={area} className="size-8" />
                <span className="font-medium"><AreaName>{area.name}</AreaName></span>
                <span className="ml-auto text-sm font-semibold tabular-nums">
                  {score ?? <span className="font-normal text-muted">{t.wheel.unscored}</span>}
                </span>
              </div>
              <ScoreScale
                area={area}
                layer={layer}
                score={score}
                disabled={disabled}
                onScore={(value) => onScore(area.id, value)}
                onFocus={() => onSelect(area.id)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
