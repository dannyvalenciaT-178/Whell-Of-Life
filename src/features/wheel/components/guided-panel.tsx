"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { AreaIcon } from "@/components/wheel/area-icon";
import { AreaName } from "@/components/wheel/area-name";
import { LayerSwatch } from "@/components/wheel/layer-swatch";
import { ScoreScale } from "@/components/wheel/score-scale";
import { t } from "@/i18n";
import { getScore, type Area, type Layer, type WheelScores } from "../types";

type GuidedPanelProps = {
  areas: readonly Area[];
  scores: WheelScores;
  selectedAreaId: string;
  disabled: boolean;
  onScore: (areaId: string, layer: Layer, score: number) => void;
  onSelect: (areaId: string) => void;
  onFinish: () => void;
};

export function GuidedPanel({
  areas,
  scores,
  selectedAreaId,
  disabled,
  onScore,
  onSelect,
  onFinish,
}: GuidedPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const index = areas.findIndex((area) => area.id === selectedAreaId);
  const area = areas[index];
  const isLast = index === areas.length - 1;

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    headingRef.current?.focus();
  }, [selectedAreaId]);

  const scale = { area, scores, disabled, onScore };

  function goTo(next: number) {
    moveFocus.current = true;
    onSelect(areas[next].id);
  }

  return (
    <section aria-label={t.modes.guided} className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-muted">{t.guided.step(index + 1, areas.length)}</p>
        <div className="mt-2 flex items-center gap-3">
          <AreaIcon area={area} />
          <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
            <AreaName>{area.name}</AreaName>
          </h2>
        </div>
        <p className="mt-3 text-lg font-medium">{area.question}</p>
        <p className="mt-1 text-muted">{area.description}</p>
      </div>

      <LayerScale layer="current" {...scale} />

      <details key={area.id} open={hasTargets(scores, area.id) || undefined}>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium underline underline-offset-4">
          {t.guided.optional}
        </summary>
        <div className="mt-2 flex flex-col gap-4">
          <LayerScale layer="desired" {...scale} />
          <LayerScale layer="goal" {...scale} />
        </div>
      </details>

      <div className="flex justify-between gap-3">
        <Button variant="secondary" disabled={index === 0} onClick={() => goTo(index - 1)}>
          {t.guided.previous}
        </Button>
        <Button onClick={() => (isLast ? onFinish() : goTo(index + 1))}>
          {isLast ? t.guided.finish : t.guided.next}
        </Button>
      </div>
    </section>
  );
}

type LayerScaleProps = {
  area: Area;
  layer: Layer;
  scores: WheelScores;
  disabled: boolean;
  onScore: GuidedPanelProps["onScore"];
};

function LayerScale({ area, layer, scores, disabled, onScore }: LayerScaleProps) {
  const score = getScore(scores, area.id, layer);
  return (
    <div>
      <p className="flex items-center gap-2 text-sm">
        <LayerSwatch layer={layer} />
        <span className="font-medium">{t.layers[layer].name}</span>
        <span className="text-muted">{t.layers[layer].hint}</span>
        <span className="ml-auto font-semibold tabular-nums">{score ?? "–"}</span>
      </p>
      <ScoreScale
        area={area}
        layer={layer}
        score={score}
        disabled={disabled}
        onScore={(value) => onScore(area.id, layer, value)}
      />
    </div>
  );
}

function hasTargets(scores: WheelScores, areaId: string): boolean {
  return (
    getScore(scores, areaId, "desired") !== null || getScore(scores, areaId, "goal") !== null
  );
}
