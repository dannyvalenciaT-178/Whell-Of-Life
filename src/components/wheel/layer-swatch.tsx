import type { Layer } from "@/features/wheel/types";

export function LayerSwatch({ layer }: { layer: Layer }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 22 12" className="h-3 w-5.5 shrink-0">
      {layer === "current" ? (
        <rect x={1} y={1} width={20} height={10} rx={2} fill="#8a8a86" />
      ) : (
        <line
          x1={1}
          y1={6}
          x2={21}
          y2={6}
          stroke="#1b1b1d"
          strokeWidth={2}
          strokeDasharray={layer === "desired" ? "5 3" : undefined}
        />
      )}
      {layer === "goal" && <circle cx={11} cy={6} r={4} fill="#1b1b1d" />}
    </svg>
  );
}
