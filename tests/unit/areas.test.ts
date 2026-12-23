import { describe, expect, it } from "vitest";
import { AREAS } from "@/features/wheel/areas";

describe("catálogo de áreas", () => {
  it("tiene las 10 áreas en su orden, con claves estables", () => {
    expect(AREAS.map((area) => area.id)).toEqual([
      "crecimiento",
      "negocios-estudios",
      "familia",
      "salud",
      "amigos",
      "recreacion",
      "amor",
      "contribucion",
      "finanzas",
      "espiritual",
    ]);
  });

  it("no repite colores ni deja textos vacíos", () => {
    expect(new Set(AREAS.map((area) => area.color)).size).toBe(AREAS.length);
    for (const area of AREAS) {
      expect(area.name && area.shortName && area.description && area.question).toBeTruthy();
    }
  });
});
