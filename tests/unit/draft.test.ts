import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { parseDraft, type WheelDraft } from "@/features/wheel/draft";
import { db, loadPublicDraft, savePublicDraft } from "@/offline/db";
import { readRescue, writeRescue } from "@/offline/rescue";
import { makeAreas } from "./fixtures";

const areas = makeAreas(2);

describe("parseDraft", () => {
  it.each([undefined, null, "x", 3, {}, { scores: null }])("descarta %j", (value) => {
    expect(parseDraft(value, areas)).toBeNull();
  });

  it("conserva lo válido y quita áreas desconocidas y puntajes imposibles", () => {
    const draft = parseDraft(
      {
        scores: {
          "area-0": { current: 7, desired: 11, goal: 4.5 },
          "area-1": { current: 0, desired: "8" },
          borrada: { current: 5 },
        },
        mode: "otro",
        selectedAreaId: "borrada",
      },
      areas,
    );
    expect(draft).toEqual({
      scores: {
        "area-0": { current: 7, desired: null, goal: null },
        "area-1": { current: 0, desired: null, goal: null },
      },
      mode: "free",
      selectedAreaId: "area-0",
    });
  });
});

describe("borrador en el dispositivo", () => {
  const draft: WheelDraft = {
    scores: { "area-0": { current: 3, desired: 9, goal: null } },
    mode: "guided",
    selectedAreaId: "area-1",
  };
  const older: WheelDraft = { ...draft, mode: "free" };
  const load = async () => parseDraft(await loadPublicDraft(), areas);

  beforeEach(async () => {
    localStorage.clear();
    await db.drafts.clear();
  });

  it("se recupera igual que se guardó y se reemplaza al volver a guardar", async () => {
    expect(await load()).toBeNull();
    await savePublicDraft(older, 1);
    await savePublicDraft(draft, 2);
    expect(await load()).toEqual(draft);
  });

  it("usa la copia de último momento solo si es más nueva", async () => {
    await savePublicDraft(older, 5);
    writeRescue(draft, 6);
    expect(await load()).toEqual(draft);
    writeRescue(draft, 4);
    expect(await load()).toEqual(older);
  });

  it("descarta la copia cuando ya está guardada, y no antes", async () => {
    writeRescue(draft, 6);
    await savePublicDraft(older, 5);
    expect(readRescue()).not.toBeNull();
    await savePublicDraft(draft, 6);
    expect(readRescue()).toBeNull();
  });

  it("ignora una copia dañada", async () => {
    localStorage.setItem("wheel-of-life:rescue", "{no es json");
    await savePublicDraft(draft, 1);
    expect(await load()).toEqual(draft);
  });
});
