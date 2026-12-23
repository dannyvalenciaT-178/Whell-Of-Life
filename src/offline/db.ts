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

const PUBLIC_DRAFT = "public";

export async function loadPublicDraft(): Promise<unknown> {
  const stored = await db.drafts.get(PUBLIC_DRAFT);
  const rescued = readRescue();
  return rescued && rescued.updatedAt > (stored?.updatedAt ?? 0) ? rescued : stored;
}

export async function savePublicDraft(draft: WheelDraft, updatedAt: number): Promise<void> {
  await db.drafts.put({ ...draft, id: PUBLIC_DRAFT, updatedAt });
  const rescued = readRescue();
  if (rescued && rescued.updatedAt <= updatedAt) clearRescue();
}
