import { describe, expect, it } from "vitest";
import { readWheel } from "@/features/wheel/reading";
import { makeAreas, makeScores } from "./fixtures";

const areas = makeAreas(4);
const read = (...values: Parameters<typeof makeScores>[1]) =>
  readWheel(areas, makeScores(areas, values));
const ids = (list?: { id: string }[]) => list?.map((area) => area.id);

describe("readWheel", () => {
  it("no compara con menos de dos áreas puntuadas", () => {
    expect(read()).toBeNull();
    expect(read([5], [null, 9, 8])).toBeNull();
  });

  it("encuentra la más alta y la más baja, con empates", () => {
    const reading = read([8], [3], [8], [5]);
    expect(reading?.highest).toMatchObject({ score: 8 });
    expect(ids(reading?.highest.areas)).toEqual(["area-0", "area-2"]);
    expect(ids(reading?.lowest.areas)).toEqual(["area-1"]);
  });

  it("trata el 0 como un puntaje y no como un vacío", () => {
    const reading = read([0], [4]);
    expect(reading?.scored).toBe(2);
    expect(reading?.lowest.score).toBe(0);
  });

  it.each([
    [2, "even"],
    [3, "someUneven"],
    [5, "someUneven"],
    [6, "uneven"],
  ])("con %i puntos de diferencia el equilibrio es %s", (spread, balance) => {
    expect(read([1], [1 + spread])).toMatchObject({ spread, balance });
  });

  it("mide la brecha contra la meta y, si falta, contra lo deseado", () => {
    expect(read([5, 10, 7], [6, 9])?.gap).toMatchObject({ size: 3, target: "desired" });
    expect(read([5, 10, 9], [6, 9])?.gap).toMatchObject({ size: 4, target: "goal" });
  });

  it("no mezcla metas y deseados cuando empatan", () => {
    const gap = read([5, null, 8], [5, 8])?.gap;
    expect(gap).toMatchObject({ size: 3, target: "goal" });
    expect(ids(gap?.areas)).toEqual(["area-0"]);
  });

  it("no hay brecha si lo marcado ya se alcanzó, y lo distingue de no haber marcado", () => {
    expect(read([8, 8], [7])).toMatchObject({ gap: null, hasTargets: true });
    expect(read([8], [7])).toMatchObject({ gap: null, hasTargets: false });
  });
});
