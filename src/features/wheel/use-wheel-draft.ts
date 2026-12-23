"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { writeRescue } from "@/offline/rescue";
import { parseDraft, type WheelDraft } from "./draft";
import { initialState, wheelReducer } from "./state";
import type { Area } from "./types";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

const SAVE_DELAY_MS = 250;

const openStore = () => import("@/offline/db");

export function useWheelDraft(areas: readonly Area[]) {
  const [state, dispatch] = useReducer(wheelReducer, areas[0].id, initialState);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const pending = useRef<{ draft: WheelDraft; updatedAt: number } | null>(null);
  const known = useRef<WheelDraft | null>(null);

  const flush = useCallback(async () => {
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    try {
      const store = await openStore();
      await store.savePublicDraft(next.draft, next.updatedAt);
      setStatus(pending.current ? "saving" : "saved");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    openStore()
      .then((store) => store.loadPublicDraft())
      .then((stored) => parseDraft(stored, areas))
      .catch(() => {
        if (!cancelled) setStatus("error");
        return null;
      })
      .then((draft) => {
        if (cancelled) return;
        dispatch({ type: "loaded", draft });
      });
    return () => {
      cancelled = true;
    };
  }, [areas]);

  const { ready, scores, mode, selectedAreaId } = state;

  useEffect(() => {
    if (!ready) return;
    const draft: WheelDraft = { scores, mode, selectedAreaId };
    const last = known.current;
    known.current = draft;
    const unchanged =
      last === null ||
      (last.scores === scores && last.mode === mode && last.selectedAreaId === selectedAreaId);
    if (unchanged) return;

    pending.current = { draft, updatedAt: Date.now() };
    if (last.scores !== scores) setStatus((s) => (s === "error" ? s : "saving"));
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ready, scores, mode, selectedAreaId, flush]);

  useEffect(() => {
    const onLeave = () => {
      const next = pending.current;
      if (next) writeRescue(next.draft, next.updatedAt);
      void flush();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") onLeave();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
      void flush();
    };
  }, [flush]);

  return { state, dispatch, status };
}
