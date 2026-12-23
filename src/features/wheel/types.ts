export const LAYERS = ["current", "desired", "goal"] as const;

export type Layer = (typeof LAYERS)[number];

export type Area = {
  id: string;
  name: string;
  shortName: string;
  color: string;
  description: string;
  question: string;
};

export type Score = number | null;

export type AreaScores = Record<Layer, Score>;

export type WheelScores = Readonly<Record<string, AreaScores>>;

export const MAX_SCORE = 10;

export const EMPTY_SCORES: AreaScores = { current: null, desired: null, goal: null };

export function getScore(scores: WheelScores, areaId: string, layer: Layer): Score {
  return scores[areaId]?.[layer] ?? null;
}

export function countScored(areas: readonly Area[], scores: WheelScores): number {
  return areas.filter((area) => getScore(scores, area.id, "current") !== null).length;
}
