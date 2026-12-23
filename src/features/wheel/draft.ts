import { EMPTY_SCORES, LAYERS, MAX_SCORE, type Area, type AreaScores, type WheelScores } from "./types";

export type WheelMode = "free" | "guided";

export type WheelDraft = {
  scores: WheelScores;
  mode: WheelMode;
  selectedAreaId: string;
};

function isScore(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_SCORE;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseDraft(value: unknown, areas: readonly Area[]): WheelDraft | null {
  if (!isRecord(value) || !isRecord(value.scores)) return null;

  const scores: Record<string, AreaScores> = {};
  for (const area of areas) {
    const stored = value.scores[area.id];
    if (!isRecord(stored)) continue;
    const entry = { ...EMPTY_SCORES };
    for (const layer of LAYERS) {
      const score = stored[layer];
      if (isScore(score)) entry[layer] = score;
    }
    scores[area.id] = entry;
  }

  return {
    scores,
    mode: value.mode === "guided" ? "guided" : "free",
    selectedAreaId:
      areas.find((area) => area.id === value.selectedAreaId)?.id ?? areas[0].id,
  };
}
