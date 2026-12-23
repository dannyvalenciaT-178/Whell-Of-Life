import { describe, expect, it } from "vitest";
import { compareWheels, findImprovement, overlay } from "@/features/history/changes";
import { recommendNextStep } from "@/features/history/next-step";
import { timelineSegments, timelineX } from "@/features/history/timeline";
import { readWheel } from "@/features/wheel/reading";
import { makeAreas, makeScores } from "./fixtures";

const areas = makeAreas(3);
const now = new Date("2026-12-23T12:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

describe("cambios entre ruedas", () => {
  const before = makeScores(areas, [[3], [5], [null]]);
  const after = makeScores(areas, [[6], [8], [4]]);
  const changes = compareWheels(areas, before, after);

  it("no inventa un cambio si falta un puntaje", () => {
    expect(changes.map((change) => change.delta)).toEqual([3, 3, null]);
  });

  it("reúne los empates en la mayor mejora", () => {
    expect(findImprovement(changes)).toEqual({ size: 3, areas: [areas[0], areas[1]] });
    expect(findImprovement(compareWheels(areas, after, before))).toBeNull();
    expect(findImprovement([])).toBeNull();
  });

  it("superpone la anterior como contorno de la posterior", () => {
    const merged = overlay(before, makeScores(areas, [[6]]));
    expect(merged["area-0"]).toEqual({ current: 6, desired: 3, goal: null });
    expect(merged["area-1"]).toEqual({ current: null, desired: 5, goal: null });
  });
});

describe("siguiente paso", () => {
  const step = (values: Parameters<typeof makeScores>[1], days = 0) =>
    recommendNextStep(readWheel(areas, makeScores(areas, values)), daysAgo(days), now);

  it("propone la mayor brecha antes que el área más baja", () => {
    expect(step([[2], [6, null, 9], [7]])).toEqual({ kind: "gap", area: areas[1], size: 3 });
    expect(step([[2], [6], [7]])).toEqual({ kind: "lowest", area: areas[0] });
  });

  it("reconoce ruedas parejas o casi vacías", () => {
    expect(step([[5], [5], [5]])).toEqual({ kind: "steady" });
    expect(step([[5]])).toEqual({ kind: "complete" });
  });

  it("a los 30 días propone repetir", () => {
    expect(step([[2], [6]], 29).kind).toBe("lowest");
    expect(step([[2], [6]], 30)).toEqual({ kind: "again", days: 30 });
  });
});

describe("línea de tiempo", () => {
  const box = { width: 100, height: 60, padding: 10 };
  const wheel = (day: number, value: number | null) => ({
    id: String(day),
    takenAt: daysAgo(-day),
    scores: makeScores(areas, [[value]]),
  });

  it("separa las fechas en proporción al tiempo", () => {
    expect(timelineX([0, 10, 40], box)).toEqual([10, 30, 90]);
    expect(timelineX([5, 5], box)).toEqual([50, 50]);
  });

  it("corta la línea donde falta un puntaje", () => {
    const wheels = [wheel(0, 0), wheel(1, 10), wheel(2, null), wheel(3, 5)];
    const segments = timelineSegments(wheels, "area-0", box);
    expect(segments.map((segment) => segment.map((point) => [point.index, point.y]))).toEqual([
      [
        [0, 50],
        [1, 10],
      ],
      [[3, 30]],
    ]);
  });
});
