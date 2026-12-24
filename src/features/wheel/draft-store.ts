import { writeRescue } from "@/offline/rescue";
import type { WheelDraft } from "./draft";
import type { WheelScores } from "./types";

export type LoadedDraft = { value: unknown; updatedAt: number; needsSync: boolean };

export type DraftStore = {
  load: () => Promise<LoadedDraft | null>;
  save: (draft: WheelDraft, updatedAt: number) => Promise<void>;
  rescue: (draft: WheelDraft, updatedAt: number) => void;
  sync?: (scores: WheelScores, updatedAt: number) => Promise<boolean>;
};

export const PUBLIC_DRAFT = "public";

export const accountDraftKey = (userId: string) => `account:${userId}`;

export const openOfflineDb = () => import("@/offline/db");

export async function forgetAccount(userId: string): Promise<void> {
  await openOfflineDb()
    .then((store) =>
      Promise.all([store.deleteDraft(accountDraftKey(userId)), store.deleteLastWheel()]),
    )
    .catch(() => undefined);
}

function deviceStore(key: string) {
  return {
    load: async () => (await openOfflineDb()).loadDraft(key),
    save: async (draft: WheelDraft, updatedAt: number) =>
      (await openOfflineDb()).saveDraft(key, draft, updatedAt),
    rescue: (draft: WheelDraft, updatedAt: number) => writeRescue(key, draft, updatedAt),
  };
}

const publicDevice = deviceStore(PUBLIC_DRAFT);

export const publicStore: DraftStore = {
  ...publicDevice,
  load: async () => {
    const value = await publicDevice.load();
    return value && { value, updatedAt: value.updatedAt, needsSync: false };
  },
};

type ServerDraft = { scores: WheelScores; updatedAt: number };

type AccountStoreOptions = {
  userId: string;
  serverDraft: ServerDraft | null;
  lastSavedAt: number;
  sync: NonNullable<DraftStore["sync"]>;
};

export function createAccountStore(options: AccountStoreOptions): DraftStore {
  const { userId, serverDraft, lastSavedAt, sync } = options;
  const device = deviceStore(accountDraftKey(userId));
  return {
    ...device,
    sync,
    load: async () => {
      const local = await device.load().catch(() => null);
      const serverAt = serverDraft?.updatedAt ?? 0;
      if (local && local.updatedAt > Math.max(serverAt, lastSavedAt)) {
        return { value: local, updatedAt: local.updatedAt, needsSync: true };
      }
      if (!local && !serverDraft) return null;
      const scores = serverDraft?.scores ?? {};
      return { value: { ...local, scores }, updatedAt: serverAt, needsSync: false };
    },
  };
}
