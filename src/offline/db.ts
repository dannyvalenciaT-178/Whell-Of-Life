import Dexie, { type EntityTable } from "dexie";
import type { WheelDraft } from "@/features/wheel/draft";
import type { WheelScores } from "@/features/wheel/types";
import { clearRescue, readRescue } from "./rescue";

type StoredDraft = WheelDraft & {
  id: string;
  updatedAt: number;
};

export type LastWheel = { userId: string; takenAt: number; scores: WheelScores };

const LAST = "last";

export const db = new Dexie("wheel-of-life") as Dexie & {
  drafts: EntityTable<StoredDraft, "id">;
  wheels: EntityTable<LastWheel & { id: string }, "id">;
};

db.version(1).stores({ drafts: "id" });
db.version(2).stores({ drafts: "id", wheels: "id" });

export async function loadDraft(key: string): Promise<{ updatedAt: number } | null> {
  const stored = await db.drafts.get(key);
  const rescued = readRescue(key);
  return rescued && rescued.updatedAt > (stored?.updatedAt ?? 0) ? rescued : (stored ?? null);
}

export async function saveDraft(key: string, draft: WheelDraft, updatedAt: number): Promise<void> {
  await db.drafts.put({ ...draft, id: key, updatedAt });
  const rescued = readRescue(key);
  if (rescued && rescued.updatedAt <= updatedAt) clearRescue(key);
}

export async function deleteDraft(key: string): Promise<void> {
  clearRescue(key);
  await db.drafts.delete(key);
}

export async function loadLastWheel(): Promise<LastWheel | null> {
  return (await db.wheels.get(LAST)) ?? null;
}

export async function saveLastWheel(wheel: LastWheel, onlyIfNewer: boolean): Promise<void> {
  await db.transaction("rw", db.wheels, async () => {
    const stored = await db.wheels.get(LAST);
    const isOlder = stored?.userId === wheel.userId && stored.takenAt > wheel.takenAt;
    if (!onlyIfNewer || !isOlder) await db.wheels.put({ ...wheel, id: LAST });
  });
}

export async function deleteLastWheel(): Promise<void> {
  await db.wheels.delete(LAST);
}
