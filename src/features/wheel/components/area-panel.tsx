"use client";

import { AreaIcon } from "@/components/wheel/area-icon";
import { AreaName } from "@/components/wheel/area-name";
import { LayerSwatch } from "@/components/wheel/layer-swatch";
import { t } from "@/i18n";
import { LAYERS, type Area, type AreaScores, type Layer } from "../types";

type AreaPanelProps = {
  area: Area;
  scores: AreaScores;
  layer: Layer;
  onClear: () => void;
};

export function AreaPanel({ area, scores, layer, onClear }: AreaPanelProps) {
  return (
    <section aria-label={area.name} className="rounded-xl bg-sunken p-4">
      <div className="flex items-center gap-3">
        <AreaIcon area={area} />
        <h2 className="font-semibold"><AreaName>{area.name}</AreaName></h2>
      </div>
      <p className="mt-2 font-medium">{area.question}</p>
      <p className="mt-1 text-sm text-muted">{area.description}</p>
      <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {LAYERS.map((item) => (
            <div key={item} className="flex items-center gap-1.5">
              <dt className="flex items-center gap-1.5 text-muted">
                <LayerSwatch layer={item} />
                {t.layers[item].name}
              </dt>
              <dd className="font-semibold tabular-nums">{scores[item] ?? "–"}</dd>
            </div>
          ))}
        </dl>
        {scores[layer] !== null && (
          <button
            type="button"
            onClick={onClear}
            aria-label={t.wheel.clearLabel(area.name, t.layers[layer].name)}
            className="min-h-11 text-sm font-medium underline underline-offset-4"
          >
            {t.wheel.clear}
          </button>
        )}
      </div>
    </section>
  );
}
