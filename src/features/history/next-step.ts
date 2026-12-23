import type { Reading } from "@/features/wheel/reading";
import type { Area } from "@/features/wheel/types";

const DAY_MS = 24 * 60 * 60 * 1000;
export const REPEAT_AFTER_DAYS = 30;

export type NextStep =
  | { kind: "again"; days: number }
  | { kind: "complete" }
  | { kind: "gap"; area: Area; size: number }
  | { kind: "lowest"; area: Area }
  | { kind: "steady" };

export function recommendNextStep(reading: Reading | null, takenAt: Date, now: Date): NextStep {
  const days = Math.floor((now.getTime() - takenAt.getTime()) / DAY_MS);
  if (days >= REPEAT_AFTER_DAYS) return { kind: "again", days };
  if (!reading) return { kind: "complete" };
  if (reading.gap) return { kind: "gap", area: reading.gap.areas[0], size: reading.gap.size };
  if (reading.spread > 0) return { kind: "lowest", area: reading.lowest.areas[0] };
  return { kind: "steady" };
}
