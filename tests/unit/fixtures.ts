import type { Area, AreaScores, WheelScores } from "@/features/wheel/types";

export function makeAreas(count: number): Area[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `area-${i}`,
    name: `Área ${i}`,
    shortName: `Área ${i}`,
    color: "#0369a1",
    description: "",
    question: "",
  }));
}

export function makeScores(
  areas: readonly Area[],
  values: ReadonlyArray<readonly [number | null, (number | null)?, (number | null)?]>,
): WheelScores {
  return Object.fromEntries(
    values.map(([current, desired = null, goal = null], i): [string, AreaScores] => [
      areas[i].id,
      { current, desired, goal },
    ]),
  );
}
