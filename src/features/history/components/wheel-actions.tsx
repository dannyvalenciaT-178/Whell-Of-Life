"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { deleteWheel } from "@/features/wheel/actions";
import { AREAS } from "@/features/wheel/areas";
import type { WheelScores } from "@/features/wheel/types";
import { t } from "@/i18n";

type WheelActionsProps = { id: string; scores: WheelScores; takenAt: Date };

export function WheelActions({ id, scores, takenAt }: WheelActionsProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDownload() {
    setWorking(true);
    setError(null);
    try {
      const { downloadWheelPng } = await import("@/features/wheel/export-image");
      await downloadWheelPng({
        areas: AREAS,
        scores,
        showDesired: true,
        showGoal: true,
        date: takenAt,
      });
    } catch {
      setError(t.actions.downloadError);
    }
    setWorking(false);
  }

  async function onDelete() {
    setWorking(true);
    setError(null);
    const result = await deleteWheel(id).catch(() => null);
    setWorking(false);
    setConfirming(false);
    if (result?.ok) router.replace("/ruedas");
    else setError(result?.message ?? t.errors.offline);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={onDownload} disabled={working}>
          {t.actions.download}
        </Button>
        <Button variant="ghost" onClick={() => setConfirming(true)} disabled={working}>
          {t.history.detail.remove}
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t.history.detail.removeTitle}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {t.history.detail.removeCancel}
            </Button>
            <Button variant="danger" onClick={onDelete} disabled={working}>
              {t.history.detail.removeConfirm}
            </Button>
          </>
        }
      >
        <p>{t.history.detail.removeBody}</p>
      </Dialog>
    </div>
  );
}
