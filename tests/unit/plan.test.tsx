import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WheelGraphic } from "@/components/wheel/wheel-graphic";
import { describeDates, describeGoal, goalPhase, periodLabel } from "@/features/plan/goal-text";
import { suggestArea } from "@/features/plan/suggestion";
import type { Goal } from "@/features/plan/types";
import { readWheel } from "@/features/wheel/reading";
import { makeAreas, makeScores } from "./fixtures";

const TODAY = "2026-12-23";
const saving: Goal = {
  id: "meta",
  title: "Ahorrar",
  unit: "Bs",
  mode: "sum",
  startValue: null,
  targetValue: 4000,
  cadence: "monthly",
  startDate: "2026-12-01",
  endDate: null,
  currentValue: 1240.5,
  percent: 31,
};

describe("texto de una meta", () => {
  it("dice cuánto va y en qué periodo", () => {
    expect(describeGoal(saving, TODAY)).toBe("1.240,5 de 4.000 Bs este mes");
    expect(describeGoal({ ...saving, cadence: "once" }, TODAY)).toBe("1.240,5 de 4.000 Bs");
  });

  it("al terminar habla del último periodo", () => {
    const ended = { ...saving, endDate: "2026-12-22" };
    expect(describeGoal(ended, TODAY)).toBe("1.240,5 de 4.000 Bs el último mes");
    expect(describeDates(ended, TODAY)).toBe("Terminó el 22 de diciembre de 2026");
  });

  it("muestra el recorrido si se llega a un valor", () => {
    const weight: Goal = {
      ...saving,
      mode: "latest",
      cadence: "once",
      unit: "kg",
      startValue: 74,
      targetValue: 68,
      currentValue: 70.8,
    };
    expect(describeGoal(weight, TODAY)).toBe("Vas en 70,8 kg, de 74 a 68 kg");
  });

  it("incluye el primer y el último día", () => {
    expect(goalPhase({ startDate: TODAY, endDate: TODAY }, TODAY)).toBe("open");
    expect(goalPhase({ startDate: "2026-12-24", endDate: null }, TODAY)).toBe("upcoming");
    expect(goalPhase({ startDate: "2026-12-01", endDate: "2026-12-22" }, TODAY)).toBe("ended");
  });

  it("no corre el día por la zona horaria", () => {
    expect(periodLabel("daily", "2026-12-01")).toBe("1/12");
    expect(periodLabel("monthly", "2026-12-01")).toBe("dic");
  });
});

describe("por dónde empezar", () => {
  const areas = makeAreas(3);

  it("prefiere la mayor brecha y, sin metas, el área más baja", () => {
    const withGoal = makeScores(areas, [[2], [5, null, 9], [7]]);
    expect(suggestArea(readWheel(areas, withGoal))).toEqual({ kind: "gap", area: areas[1] });
    const plain = makeScores(areas, [[4], [2], [7]]);
    expect(suggestArea(readWheel(areas, plain))).toEqual({ kind: "lowest", area: areas[1] });
  });

  it("no sugiere nada sin datos o con la rueda pareja", () => {
    expect(suggestArea(null)).toBeNull();
    expect(suggestArea(readWheel(areas, makeScores(areas, [[5], [5], [5]])))).toBeNull();
  });
});

describe("anillo de avance", () => {
  const areas = makeAreas(3);
  const draw = (progress?: Record<string, number>) =>
    render(
      <svg>
        <WheelGraphic areas={areas} scores={{}} idPrefix="prueba" progress={progress} />
      </svg>,
    ).container;

  it("solo aparece en las áreas con plan, también al 0 %", () => {
    const rings = draw({ "area-0": 0, "area-2": 40 }).querySelectorAll("[data-progress]");
    expect([...rings].map((ring) => ring.querySelectorAll("path").length)).toEqual([1, 2]);
    expect(draw().querySelector("[data-progress]")).toBeNull();
  });
});
