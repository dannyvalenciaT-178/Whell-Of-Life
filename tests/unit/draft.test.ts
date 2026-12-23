import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { parseDraft, type WheelDraft } from "@/features/wheel/draft";
import { db, loadDraft, saveDraft } from "@/offline/db";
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
  const load = async () => parseDraft(await loadDraft("public"), areas);

  beforeEach(async () => {
    localStorage.clear();
    await db.drafts.clear();
  });

  it("se recupera igual que se guardó y se reemplaza al volver a guardar", async () => {
    expect(await load()).toBeNull();
    await saveDraft("public", older, 1);
    await saveDraft("public", draft, 2);
    expect(await load()).toEqual(draft);
  });

  it("usa la copia de último momento solo si es más nueva", async () => {
    await saveDraft("public", older, 5);
    writeRescue("public", draft, 6);
    expect(await load()).toEqual(draft);
    writeRescue("public", draft, 4);
    expect(await load()).toEqual(older);
  });

  it("descarta la copia cuando ya está guardada, y no antes", async () => {
    writeRescue("public", draft, 6);
    await saveDraft("public", older, 5);
    expect(readRescue("public")).not.toBeNull();
    await saveDraft("public", draft, 6);
    expect(readRescue("public")).toBeNull();
  });

  it("ignora una copia dañada", async () => {
    localStorage.setItem("wheel-of-life:rescue:public", "{no es json");
    await saveDraft("public", draft, 1);
    expect(await load()).toEqual(draft);
  });
});
