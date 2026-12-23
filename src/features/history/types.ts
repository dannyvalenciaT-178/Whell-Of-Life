import type { WheelScores } from "@/features/wheel/types";

export type DatedWheel = { id: string; takenAt: Date; scores: WheelScores };

export type SavedWheel = DatedWheel & { shared: boolean };
