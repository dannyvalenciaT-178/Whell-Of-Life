import { getScore, type Area, type Score, type WheelScores } from "@/features/wheel/types";

export type AreaChange = { area: Area; before: Score; after: Score; delta: number | null };

export function compareWheels(
  areas: readonly Area[],
  before: WheelScores,
  after: WheelScores,
): AreaChange[] {
  return areas.map((area) => {
    const first = getScore(before, area.id, "current");
    const last = getScore(after, area.id, "current");
    return {
      area,
      before: first,
      after: last,
      delta: first === null || last === null ? null : last - first,
    };
  });
}

export type Improvement = { size: number; areas: Area[] };

export function findImprovement(changes: readonly AreaChange[]): Improvement | null {
  const size = Math.max(0, ...changes.map((change) => change.delta ?? 0));
  if (size === 0) return null;
  return { size, areas: changes.filter((change) => change.delta === size).map(({ area }) => area) };
}

export function overlay(before: WheelScores, after: WheelScores): WheelScores {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  return Object.fromEntries(
    [...ids].map((id) => [
      id,
      {
        current: getScore(after, id, "current"),
        desired: getScore(before, id, "current"),
        goal: null,
      },
    ]),
  );
}
