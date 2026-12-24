"use client";

import { useEffect, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { AREAS } from "@/features/wheel/areas";
import { ReadingPanel } from "@/features/wheel/components/reading-panel";
import { WheelSummary } from "@/features/wheel/components/wheel-summary";
import { parseDraft } from "@/features/wheel/draft";
import { openOfflineDb } from "@/features/wheel/draft-store";
import { readWheel } from "@/features/wheel/reading";
import type { WheelScores } from "@/features/wheel/types";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import { leaveTo } from "@/lib/leave-to";
import { returnPath } from "../return-path";

type Found = { takenAt: Date; scores: WheelScores };

export function LastWheel() {
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    let cancelled = false;
    openOfflineDb()
      .then((store) => store.loadLastWheel())
      .catch(() => null)
      .then((stored) => {
        const scores = parseDraft(stored, AREAS)?.scores;
        if (cancelled || !stored || !scores) return;
        setFound({ takenAt: new Date(stored.takenAt), scores });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const text = t.offline;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={() => leaveTo(returnPath(window.location.href))}>{text.retry}</Button>
        <a href="/rueda" className={buttonClass("secondary")}>
          {text.evaluate}
        </a>
      </div>
      {found && (
        <>
          <Notice>{text.stillSignedIn}</Notice>
          <Card className="flex flex-col gap-6">
            <div>
              <h2 className="text-xl font-semibold">{t.history.summaryTitle}</h2>
              <p className="text-sm text-muted">{formatDate(found.takenAt)}</p>
            </div>
            <WheelSummary
              scores={found.scores}
              label={t.history.wheelOf(formatDate(found.takenAt))}
              idPrefix="ultima"
            />
            <ReadingPanel reading={readWheel(AREAS, found.scores)} total={AREAS.length} />
          </Card>
        </>
      )}
    </div>
  );
}
