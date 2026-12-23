import { getScore, MAX_SCORE } from "@/features/wheel/types";
import type { DatedWheel } from "./types";

export type TimelineBox = { width: number; height: number; padding: number };

export type TimelinePoint = { index: number; x: number; y: number; score: number };

const round = (value: number) => Number(value.toFixed(2));

export function scoreToY(score: number, box: TimelineBox): number {
  const usable = box.height - box.padding * 2;
  return round(box.padding + usable * (1 - score / MAX_SCORE));
}

export function timelineX(times: readonly number[], box: TimelineBox): number[] {
  const first = times[0];
  const range = times[times.length - 1] - first;
  const usable = box.width - box.padding * 2;
  return times.map((time) =>
    round(range === 0 ? box.width / 2 : box.padding + (usable * (time - first)) / range),
  );
}

export function timelineSegments(
  wheels: readonly DatedWheel[],
  areaId: string,
  box: TimelineBox,
): TimelinePoint[][] {
  const xs = timelineX(
    wheels.map((wheel) => wheel.takenAt.getTime()),
    box,
  );
  const segments: TimelinePoint[][] = [];
  let current: TimelinePoint[] = [];
  wheels.forEach((wheel, index) => {
    const score = getScore(wheel.scores, areaId, "current");
    if (score === null) {
      if (current.length) segments.push(current);
      current = [];
      return;
    }
    current.push({ index, x: xs[index], y: scoreToY(score, box), score });
  });
  if (current.length) segments.push(current);
  return segments;
}
