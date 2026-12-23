import { getScore, type Area, type WheelScores } from "./types";

export type Extreme = { score: number; areas: Area[] };

export type Gap = {
  size: number;
  target: "goal" | "desired";
  areas: Area[];
};

export type Balance = "even" | "someUneven" | "uneven";

export type Reading = {
  scored: number;
  highest: Extreme;
  lowest: Extreme;
  spread: number;
  balance: Balance;
  gap: Gap | null;
  hasTargets: boolean;
};

const MIN_AREAS = 2;

export function readWheel(areas: readonly Area[], scores: WheelScores): Reading | null {
  const scored = areas.flatMap((area) => {
    const current = getScore(scores, area.id, "current");
    return current === null ? [] : [{ area, current }];
  });
  if (scored.length < MIN_AREAS) return null;

  const values = scored.map((item) => item.current);
  const extreme = (score: number): Extreme => ({
    score,
    areas: scored.filter((item) => item.current === score).map((item) => item.area),
  });
  const highest = extreme(Math.max(...values));
  const lowest = extreme(Math.min(...values));
  const spread = highest.score - lowest.score;

  const gaps = scored.flatMap(({ area, current }) => {
    const goal = getScore(scores, area.id, "goal");
    const target = goal ?? getScore(scores, area.id, "desired");
    if (target === null) return [];
    const kind: Gap["target"] = goal === null ? "desired" : "goal";
    return [{ area, size: target - current, kind }];
  });
  const size = Math.max(0, ...gaps.map((item) => item.size));
  const widest = gaps.filter((item) => item.size === size);
  const target: Gap["target"] = widest.some((item) => item.kind === "goal") ? "goal" : "desired";

  return {
    scored: scored.length,
    highest,
    lowest,
    spread,
    balance: spread <= 2 ? "even" : spread <= 5 ? "someUneven" : "uneven",
    gap:
      size > 0
        ? {
            size,
            target,
            areas: widest.filter((item) => item.kind === target).map((item) => item.area),
          }
        : null,
    hasTargets: gaps.length > 0,
  };
}
