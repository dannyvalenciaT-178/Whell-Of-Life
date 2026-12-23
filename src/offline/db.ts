import Dexie, { type EntityTable } from "dexie";
import type { WheelDraft } from "@/features/wheel/draft";
import { clearRescue, readRescue } from "./rescue";

type StoredDraft = WheelDraft & {
  id: string;
  updatedAt: number;
};

export const db = new Dexie("wheel-of-life") as Dexie & {
  drafts: EntityTable<StoredDraft, "id">;
};

db.version(1).stores({ drafts: "id" });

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
