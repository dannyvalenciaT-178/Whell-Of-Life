"use client";

import { LayerSwatch } from "@/components/wheel/layer-swatch";
import { Segmented } from "@/components/ui/segmented";
import { t } from "@/i18n";
import { LAYERS, type Layer } from "../types";

type LayerControlsProps = {
  active: Layer;
  visible: Record<"desired" | "goal", boolean>;
  onActivate: (layer: Layer) => void;
  onToggle: (layer: "desired" | "goal", visible: boolean) => void;
};

export function LayerControls({ active, visible, onActivate, onToggle }: LayerControlsProps) {
  return (
    <div className="mt-4 flex flex-col gap-3">
      <Segmented
        legend={t.layerControls.legend}
        value={active}
        onChange={onActivate}
        options={LAYERS.map((layer) => ({
          value: layer,
          label: (
            <>
              <LayerSwatch layer={layer} />
              {t.layers[layer].name}
            </>
          ),
        }))}
      />
      <p className="text-sm text-muted">{t.layers[active].hint}</p>
      <fieldset className="flex flex-wrap gap-x-5">
        <legend className="sr-only">{t.layerControls.visibility}</legend>
        {(["desired", "goal"] as const).map((layer) => (
          <label key={layer} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={visible[layer]}
              disabled={active === layer}
              onChange={(event) => onToggle(layer, event.target.checked)}
              className="size-5 accent-ink"
            />
            {t.layerControls.show(t.layers[layer].name)}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
