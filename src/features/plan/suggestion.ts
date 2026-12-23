import type { Reading } from "@/features/wheel/reading";
import type { Area } from "@/features/wheel/types";

export type Suggestion = { kind: "gap" | "lowest"; area: Area };

export function suggestArea(reading: Reading | null): Suggestion | null {
  if (!reading) return null;
  if (reading.gap) return { kind: "gap", area: reading.gap.areas[0] };
  return reading.spread > 0 ? { kind: "lowest", area: reading.lowest.areas[0] } : null;
}
