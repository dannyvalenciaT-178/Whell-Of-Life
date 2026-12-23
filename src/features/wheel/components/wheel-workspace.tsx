"use client";

import { useMemo, useRef, useState, type ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { Wheel } from "@/components/wheel/wheel";
import { t } from "@/i18n";
import { AREAS } from "../areas";
import type { DraftStore } from "../draft-store";
import { readWheel } from "../reading";
import {
  countScored,
  EMPTY_SCORES,
  type Layer,
  type Score,
  type WheelScores,
} from "../types";
import { useWheelDraft, type SaveStatus, type TakenDraft } from "../use-wheel-draft";
import { AreaList } from "./area-list";
import { AreaPanel } from "./area-panel";
import { GuidedPanel } from "./guided-panel";
import { LayerControls } from "./layer-controls";
import { ReadingPanel } from "./reading-panel";

export type SaveActionProps = {
  scores: WheelScores;
  scored: number;
  takeForSaving: () => TakenDraft;
  onSaved: () => void;
};

type WheelWorkspaceProps = { store: DraftStore; SaveAction: ComponentType<SaveActionProps> };

export function WheelWorkspace({ store, SaveAction }: WheelWorkspaceProps) {
  const { state, dispatch, status, takeForSaving } = useWheelDraft(AREAS, store);
  const { ready, scores, mode, selectedAreaId, activeLayer, visible } = state;
  const [confirmReset, setConfirmReset] = useState(false);
  const [download, setDownload] = useState<"idle" | "working" | "error">("idle");
  const readingRef = useRef<HTMLHeadingElement>(null);

  const reading = useMemo(() => readWheel(AREAS, scores), [scores]);
  const scored = countScored(AREAS, scores);
  const selected = AREAS.find((area) => area.id === selectedAreaId) ?? AREAS[0];

  const setScore = (areaId: string, layer: Layer, score: Score) =>
    dispatch({ type: "score", areaId, layer, score });
  const select = (areaId: string) => dispatch({ type: "select", areaId });

  async function onDownload() {
    setDownload("working");
    try {
      const { downloadWheelPng } = await import("../export-image");
      await downloadWheelPng({
        areas: AREAS,
        scores,
        showDesired: visible.desired,
        showGoal: visible.goal,
        date: new Date(),
      });
      setDownload("idle");
    } catch {
      setDownload("error");
    }
  }

  function showReading() {
    readingRef.current?.focus({ preventScroll: true });
    readingRef.current?.scrollIntoView({ block: "start" });
  }

  const wheelCard = (
    <Card key="wheel" className="lg:sticky lg:top-4">
      <div className="mx-auto max-w-130">
        <Wheel
          areas={AREAS}
          scores={scores}
          layer={activeLayer}
          showDesired={visible.desired}
          showGoal={visible.goal}
          selectedAreaId={selectedAreaId}
          disabled={!ready}
          onScore={(areaId, score) => setScore(areaId, activeLayer, score)}
          onSelect={select}
        />
      </div>
      <p className="mt-2 text-center text-sm text-muted">{t.wheel.dragHint}</p>
      {mode === "free" && (
        <LayerControls
          active={activeLayer}
          visible={visible}
          onActivate={(layer) => dispatch({ type: "layer", layer })}
          onToggle={(layer, value) =>
            dispatch({ type: "visibility", layer, visible: value })
          }
        />
      )}
    </Card>
  );

  const panelCard = (
    <Card key="panel">
      {mode === "guided" ? (
        <GuidedPanel
          areas={AREAS}
          scores={scores}
          selectedAreaId={selectedAreaId}
          disabled={!ready}
          onScore={setScore}
          onSelect={select}
          onFinish={showReading}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <AreaPanel
            area={selected}
            scores={scores[selected.id] ?? EMPTY_SCORES}
            layer={activeLayer}
            onClear={() => setScore(selected.id, activeLayer, null)}
          />
          <AreaList
            areas={AREAS}
            scores={scores}
            layer={activeLayer}
            selectedAreaId={selectedAreaId}
            disabled={!ready}
            onScore={(areaId, score) => setScore(areaId, activeLayer, score)}
            onSelect={select}
          />
        </div>
      )}
    </Card>
  );

  return (
    <div className="flex flex-col gap-6" data-ready={ready}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          legend={t.modes.legend}
          hideLegend
          value={mode}
          onChange={(value) => dispatch({ type: "mode", mode: value })}
          options={[
            { value: "free", label: t.modes.free },
            { value: "guided", label: t.modes.guided },
          ]}
          className="sm:w-72"
        />
        <Progress
          scored={scored}
          total={AREAS.length}
          status={ready ? status : "loading"}
          inAccount={Boolean(store.sync)}
        />
      </div>

      {status === "error" && (
        <Notice tone="error" title={t.draft.errorTitle}>
          {t.draft.errorBody}
        </Notice>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {mode === "guided" ? [panelCard, wheelCard] : [wheelCard, panelCard]}
      </div>

      <Card className="flex flex-col gap-6">
        <ReadingPanel reading={reading} total={AREAS.length} headingRef={readingRef} />
        {download === "error" && <Notice tone="error">{t.actions.downloadError}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <SaveAction
            scores={scores}
            scored={scored}
            takeForSaving={takeForSaving}
            onSaved={() => dispatch({ type: "reset", firstAreaId: AREAS[0].id })}
          />
          <Button
            variant="secondary"
            onClick={onDownload}
            disabled={scored === 0 || download === "working"}
          >
            {download === "working" ? t.actions.downloading : t.actions.download}
          </Button>
          <Button
            variant="secondary"
            onClick={() => setConfirmReset(true)}
            disabled={Object.keys(scores).length === 0}
          >
            {t.actions.reset}
          </Button>
        </div>
      </Card>

      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t.resetDialog.title}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              {t.resetDialog.cancel}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                dispatch({ type: "reset", firstAreaId: AREAS[0].id });
                setConfirmReset(false);
              }}
            >
              {t.resetDialog.confirm}
            </Button>
          </>
        }
      >
        <p>{t.resetDialog.body}</p>
      </Dialog>
    </div>
  );
}

type ProgressProps = {
  scored: number;
  total: number;
  status: SaveStatus | "loading";
  inAccount: boolean;
};

function Progress({ scored, total, status, inAccount }: ProgressProps) {
  const saveText = {
    loading: t.draft.loading,
    idle: inAccount ? t.draft.account : t.draft.local,
    saving: t.draft.saving,
    saved: t.draft.saved,
    synced: t.draft.synced,
    waiting: t.draft.waiting,
    error: t.draft.errorTitle,
  }[status];
  return (
    <div className="flex flex-col gap-1.5 sm:w-72">
      <p className="text-sm font-medium">{t.progress.value(scored, total)}</p>
      <div
        role="progressbar"
        aria-label={t.progress.label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={scored}
        className="h-2 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-ink transition-[width] motion-reduce:transition-none"
          style={{ width: `${(scored / total) * 100}%` }}
        />
      </div>
      <p className="text-xs text-muted">{saveText}</p>
    </div>
  );
}
