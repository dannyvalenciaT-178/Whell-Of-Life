"use client";

import { useEffect } from "react";
import { openOfflineDb } from "@/features/wheel/draft-store";
import type { WheelScores } from "@/features/wheel/types";

type RememberWheelProps = {
  userId: string;
  wheel: { takenAt: number; scores: WheelScores } | null;
  onlyIfNewer?: boolean;
};

export function RememberWheel({ userId, wheel, onlyIfNewer = false }: RememberWheelProps) {
  useEffect(() => {
    openOfflineDb()
      .then((store) =>
        wheel ? store.saveLastWheel({ userId, ...wheel }, onlyIfNewer) : store.deleteLastWheel(),
      )
      .catch(() => undefined);
  }, [userId, wheel, onlyIfNewer]);

  return null;
}
