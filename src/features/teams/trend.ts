import {
  timelineSegments,
  type TimelineBox,
  type TimelinePoint,
} from "@/features/history/timeline";
import type { DatedWheel } from "@/features/history/types";
import { EMPTY_SCORES } from "@/features/wheel/types";
import type { AreaSummary, TrendPoint } from "./types";

export type TrendMonth = { month: string; areas: Readonly<Record<string, AreaSummary>> };

export function groupByMonth(points: readonly TrendPoint[]): TrendMonth[] {
  const months = new Map<string, Record<string, AreaSummary>>();
  for (const { month, ...summary } of points) {
    const areas = months.get(month) ?? {};
    areas[summary.areaId] = summary;
    months.set(month, areas);
  }
  return [...months].map(([month, areas]) => ({ month, areas }));
}

export type TrendSegment = {
  average: TimelinePoint[];
  lowest: TimelinePoint[];
  highest: TimelinePoint[];
};

const MEASURES = ["average", "lowest", "highest"] as const;

export function trendSegments(
  months: readonly TrendMonth[],
  areaId: string,
  box: TimelineBox,
): TrendSegment[] {
  const [average, lowest, highest] = MEASURES.map((measure) =>
    timelineSegments(
      months.map(
        ({ month, areas }): DatedWheel => ({
          id: month,
          takenAt: new Date(`${month}T00:00:00Z`),
          scores: {
            [areaId]: { ...EMPTY_SCORES, current: areas[areaId]?.[measure] ?? null },
          },
        }),
      ),
      areaId,
      box,
    ),
  );
  return average.map((points, index) => ({
    average: points,
    lowest: lowest[index],
    highest: highest[index],
  }));
}
