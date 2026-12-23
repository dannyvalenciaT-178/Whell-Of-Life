"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { createUuid } from "@/lib/uuid";
import { refreshWheels, saveDeviceWheel } from "../actions";
import { AREAS } from "../areas";
import { parseDraft } from "../draft";
import { openOfflineDb, PUBLIC_DRAFT, publicStore } from "../draft-store";
import { countScored, type WheelScores } from "../types";
import { WheelSummary } from "./wheel-summary";

type Found = { id: string; scores: WheelScores; updatedAt: number };

type DeviceWheelProps = { startAt: string | null };

export function DeviceWheel({ startAt }: DeviceWheelProps) {
  const [found, setFound] = useState<Found | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    publicStore
      .load()
      .catch(() => null)
      .then((stored) => {
        if (cancelled) return;
        const scores = stored && parseDraft(stored.value, AREAS)?.scores;
        setFound(
          stored && scores && countScored(AREAS, scores) > 0
            ? { id: createUuid(), scores, updatedAt: stored.updatedAt }
            : null,
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!found) {
    if (!startAt) return null;
    if (found === undefined) return <p className="text-muted">{t.account.wheel.looking}</p>;
    return (
      <Card className="flex flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">{t.account.wheel.noneTitle}</h2>
        <p className="text-muted">{t.account.wheel.noneBody}</p>
        <Link href={startAt} className={buttonClass()}>
          {t.account.wheel.go}
        </Link>
      </Card>
    );
  }

  const onSave = () =>
    startTransition(async () => {
      setError(null);
      const result = await saveDeviceWheel(found).catch(() => null);
      if (!result?.ok) {
        setError(result?.message ?? t.errors.offline);
        return;
      }
      await openOfflineDb()
        .then((store) => store.deleteDraft(PUBLIC_DRAFT))
        .catch(() => undefined);
      await refreshWheels();
      setFound(null);
    });

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{t.account.wheel.onDeviceTitle}</h2>
      <p className="text-muted">{t.account.wheel.onDeviceBody}</p>
      <WheelSummary
        scores={found.scores}
        label={t.account.wheel.onDeviceLabel}
        idPrefix="dispositivo"
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button onClick={onSave} disabled={pending} className="sm:self-start">
        {t.account.wheel.save}
      </Button>
    </Card>
  );
}
