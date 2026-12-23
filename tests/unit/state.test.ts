import { describe, expect, it } from "vitest";
import { initialState, wheelReducer } from "@/features/wheel/state";

const ready = wheelReducer(initialState("a"), { type: "loaded", draft: null });

describe("wheelReducer", () => {
  it("ignora puntajes hasta leer el borrador, para no pisarlo", () => {
    const state = initialState("a");
    expect(wheelReducer(state, { type: "score", areaId: "a", layer: "current", score: 5 })).toBe(
      state,
    );
  });

  it("carga el borrador una sola vez", () => {
    const edited = wheelReducer(ready, { type: "score", areaId: "a", layer: "current", score: 5 });
    const again = wheelReducer(edited, {
      type: "loaded",
      draft: { scores: {}, mode: "guided", selectedAreaId: "b" },
    });
    expect(again).toBe(edited);
  });

  it("puntúa una capa sin tocar las demás y selecciona el área", () => {
    let state = wheelReducer(ready, { type: "score", areaId: "b", layer: "current", score: 5 });
    state = wheelReducer(state, { type: "score", areaId: "b", layer: "goal", score: 8 });
    expect(state.scores.b).toEqual({ current: 5, desired: null, goal: 8 });
    expect(state.selectedAreaId).toBe("b");
  });

  it("muestra una capa oculta al editarla", () => {
    const hidden = wheelReducer(ready, { type: "visibility", layer: "goal", visible: false });
    expect(wheelReducer(hidden, { type: "layer", layer: "goal" }).visible.goal).toBe(true);
    expect(
      wheelReducer(hidden, { type: "score", areaId: "a", layer: "goal", score: 1 }).visible.goal,
    ).toBe(true);
  });

  it("empezar de nuevo borra los puntajes y conserva el modo", () => {
    let state = wheelReducer(ready, { type: "mode", mode: "guided" });
    state = wheelReducer(state, { type: "score", areaId: "b", layer: "current", score: 5 });
    state = wheelReducer(state, { type: "reset", firstAreaId: "a" });
    expect(state).toMatchObject({ scores: {}, mode: "guided", selectedAreaId: "a", ready: true });
  });
});
