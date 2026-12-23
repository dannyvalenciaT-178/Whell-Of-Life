import { describe, expect, it } from "vitest";
import {
  arcLine,
  isLowerHalf,
  pointToScore,
  pointToSector,
  polar,
  scoreToRadius,
  sectorAt,
} from "@/features/wheel/geometry";

const COUNTS = [8, 9, 10, 11, 12];

describe("sectores", () => {
  it.each(COUNTS)("%i áreas cubren la vuelta completa sin huecos", (count) => {
    const sectors = Array.from({ length: count }, (_, i) => sectorAt(i, count));
    expect(sectors[0].start).toBe(0);
    expect(sectors[count - 1].end).toBeCloseTo(Math.PI * 2);
    for (let i = 1; i < count; i++) expect(sectors[i].start).toBeCloseTo(sectors[i - 1].end);
  });

  it.each(COUNTS)("con %i áreas, el centro de cada sector vuelve a su índice", (count) => {
    for (let i = 0; i < count; i++) {
      const { x, y } = polar(80, sectorAt(i, count).mid);
      expect(pointToSector(x, y, count)).toBe(i);
    }
  });

  it("empieza arriba y avanza en sentido horario", () => {
    expect(polar(10, 0)).toEqual({ x: 0, y: -10 });
    expect(pointToSector(1, -10, 10)).toBe(0);
    expect(pointToSector(-1, -10, 10)).toBe(9);
  });
});

describe("puntaje y radio", () => {
  it("son inversos en los once valores", () => {
    for (let score = 0; score <= 10; score++) {
      expect(pointToScore(0, -scoreToRadius(score, 146), 146)).toBe(score);
    }
  });

  it("ajusta al entero más cercano", () => {
    expect(pointToScore(0, -64, 100)).toBe(6);
    expect(pointToScore(0, -66, 100)).toBe(7);
    expect(pointToScore(0, -4, 100)).toBe(0);
  });

  it("no pasa de 10 fuera del disco", () => {
    expect(pointToScore(300, 300, 100)).toBe(10);
  });
});

describe("arcos", () => {
  it("invierte el sentido para los textos de la mitad inferior", () => {
    expect(isLowerHalf(0)).toBe(false);
    expect(isLowerHalf(Math.PI)).toBe(true);
    expect(isLowerHalf(Math.PI / 2)).toBe(false);
    expect(arcLine(10, 0, 1)).toContain("0,0,1,");
    expect(arcLine(10, 1, 0)).toContain("0,0,0,");
  });
});
