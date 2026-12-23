"use client";

import { useId } from "react";
import { t } from "@/i18n";
import { MAX_SCORE, type Area, type Layer, type Score } from "@/features/wheel/types";
import { cn } from "@/lib/cn";

const VALUES = Array.from({ length: MAX_SCORE + 1 }, (_, value) => value);

type ScoreScaleProps = {
  area: Area;
  layer: Layer;
  score: Score;
  disabled?: boolean;
  onScore: (score: number) => void;
  onFocus?: () => void;
};

export function ScoreScale({ area, layer, score, disabled, onScore, onFocus }: ScoreScaleProps) {
  const name = useId();
  return (
    <fieldset className="min-w-0" disabled={disabled} onFocus={onFocus}>
      <legend className="sr-only">{t.wheel.scaleLegend(area.name, t.layers[layer].name)}</legend>
      <div className="grid grid-cols-11">
        {VALUES.map((value) => {
          const filled = score !== null && value <= score;
          return (
            <label
              key={value}
              className={cn(
                "group relative flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-0.5",
                "has-focus-visible:outline-3 has-focus-visible:outline-focus",
              )}
            >
              <input
                type="radio"
                name={name}
                value={value}
                checked={score === value}
                onChange={() => onScore(value)}
                className="absolute inset-0 cursor-pointer appearance-none outline-none"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-full rounded-sm transition-colors motion-reduce:transition-none",
                  !filled && "bg-line group-hover:bg-control",
                )}
                style={filled ? { backgroundColor: area.color } : undefined}
              />
              <span
                className={cn(
                  "text-xs tabular-nums",
                  score === value ? "font-bold text-ink" : "text-muted",
                )}
              >
                {value}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
