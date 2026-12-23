"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { parseDraft, type WheelDraft } from "./draft";
import type { DraftStore } from "./draft-store";
import { initialState, wheelReducer } from "./state";
import type { Area, WheelScores } from "./types";

export type SaveStatus = "idle" | "saving" | "saved" | "synced" | "waiting" | "error";

export type TakenDraft = { updatedAt: number; putBack: () => void };

type Pending<T> = { value: T; updatedAt: number };

const SAVE_DELAY_MS = 250;
const SYNC_DELAY_MS = 1500;

export function useWheelDraft(areas: readonly Area[], store: DraftStore) {
  const [state, dispatch] = useReducer(wheelReducer, areas[0].id, initialState);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const pending = useRef<Pending<WheelDraft> | null>(null);
  const unsynced = useRef<Pending<WheelScores> | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const known = useRef<WheelDraft | null>(null);
  const changedAt = useRef(0);

  const sync = useCallback(async () => {
    const next = unsynced.current;
    if (!store.sync || !next) return;
    clearTimeout(syncTimer.current);
    unsynced.current = null;
    const reached = await store.sync(next.value, next.updatedAt).catch(() => false);
    if (unsynced.current) return;
    if (!reached) unsynced.current = next;
    setStatus(reached ? "synced" : "waiting");
  }, [store]);

  const flush = useCallback(async () => {
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    try {
      await store.save(next.value, next.updatedAt);
      if (!store.sync) setStatus(pending.current ? "saving" : "saved");
    } catch {
      if (!store.sync) setStatus("error");
    }
  }, [store]);

  useEffect(() => {
    let cancelled = false;
    store
      .load()
      .catch(() => {
        if (!cancelled) setStatus("error");
        return null;
      })
      .then((loaded) => {
        if (cancelled) return;
        const draft = loaded && parseDraft(loaded.value, areas);
        dispatch({ type: "loaded", draft });
        if (!loaded || !draft) return;
        changedAt.current = loaded.updatedAt;
        if (loaded.needsSync) {
          unsynced.current = { value: draft.scores, updatedAt: loaded.updatedAt };
          void sync();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [areas, store, sync]);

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

    const scoresChanged = last.scores !== scores;
    if (scoresChanged) {
      changedAt.current = Date.now();
      setStatus((current) => (current === "error" ? current : "saving"));
      if (store.sync) {
        unsynced.current = { value: scores, updatedAt: changedAt.current };
        clearTimeout(syncTimer.current);
        syncTimer.current = setTimeout(sync, SYNC_DELAY_MS);
      }
    }
    const updatedAt = store.sync ? changedAt.current : Date.now();
    pending.current = { value: draft, updatedAt };
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ready, scores, mode, selectedAreaId, flush, store, sync]);

  useEffect(() => {
    const onLeave = () => {
      const next = pending.current;
      if (next) store.rescue(next.value, next.updatedAt);
      void flush();
      void sync();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") onLeave();
    };
    const onOnline = () => void sync();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("online", onOnline);
      void flush();
      void sync();
    };
  }, [flush, store, sync]);

  const takeForSaving = useCallback((): TakenDraft => {
    const taken = unsynced.current;
    clearTimeout(syncTimer.current);
    unsynced.current = null;
    return {
      updatedAt: changedAt.current,
      putBack: () => {
        unsynced.current ??= taken;
        void sync();
      },
    };
  }, [sync]);

  return { state, dispatch, status, takeForSaving };
}
