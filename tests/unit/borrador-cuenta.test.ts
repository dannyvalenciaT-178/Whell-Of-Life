import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { accountDraftKey, createAccountStore } from "@/features/wheel/draft-store";
import { deleteDraft, saveDraft } from "@/offline/db";

const USER = "persona";
const scores = (current: number) => ({ salud: { current, desired: null, goal: null } });

const open = (server: { current: number; updatedAt: number } | null, lastSavedAt = 0) =>
  createAccountStore({
    userId: USER,
    serverDraft: server && { scores: scores(server.current), updatedAt: server.updatedAt },
    lastSavedAt,
    sync: vi.fn(),
  }).load();

const onDevice = (current: number, updatedAt: number) =>
  saveDraft(
    accountDraftKey(USER),
    { scores: scores(current), mode: "guided", selectedAreaId: "amor" },
    updatedAt,
  );

afterEach(() => deleteDraft(accountDraftKey(USER)));

describe("borrador de la cuenta", () => {
  it("sin nada guardado empieza vacío", async () => {
    expect(await open(null)).toBeNull();
  });

  it("usa lo del dispositivo si es más nuevo, y pide sincronizarlo", async () => {
    await onDevice(4, 20);
    const loaded = await open({ current: 9, updatedAt: 10 });
    expect(loaded).toMatchObject({ value: { scores: scores(4) }, updatedAt: 20, needsSync: true });
  });

  it("usa lo del servidor si es más nuevo, sin perder el modo elegido aquí", async () => {
    await onDevice(4, 10);
    const loaded = await open({ current: 9, updatedAt: 20 });
    expect(loaded).toMatchObject({
      value: { scores: scores(9), mode: "guided" },
      needsSync: false,
    });
  });

  it("descarta una copia anterior a la última rueda guardada", async () => {
    await onDevice(4, 10);
    expect(await open(null, 15)).toMatchObject({ value: { scores: {} }, needsSync: false });
  });
});
