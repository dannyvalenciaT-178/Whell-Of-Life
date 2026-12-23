import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { WheelGraphic } from "@/components/wheel/wheel-graphic";
import { TeamTrend } from "@/features/teams/components/team-trend";
import { parseFilters, teamHref } from "@/features/teams/filters";
import { heatColor } from "@/features/teams/heat-color";
import { groupByMonth, trendSegments } from "@/features/teams/trend";
import type { TrendPoint } from "@/features/teams/types";
import { AREAS } from "@/features/wheel/areas";

const TODAY = "2026-12-23";
const ID = "0b3f2a52-7d3c-4c39-8f0e-0d6f6d5a1c11";

describe("filtros del equipo", () => {
  test("sin filtros muestra el último año", () => {
    expect(parseFilters({}, TODAY)).toEqual({
      from: "2025-12-23",
      to: TODAY,
      areaId: null,
      after: null,
      isDefault: true,
    });
  });

  test.each([
    ["fechas futuras", { hasta: "2030-01-01" }, "2025-12-23", TODAY],
    ["fechas al revés", { desde: "2026-06-01", hasta: "2026-03-01" }, "2025-03-01", "2026-03-01"],
    ["rangos enormes", { desde: "1900-01-01" }, "2021-12-23", TODAY],
    ["texto cualquiera", { desde: "ayer", hasta: "x", area: "hogar", tras: "1" }, "2025-12-23", TODAY],
  ])("corrige %s", (_, params, from, to) => {
    expect(parseFilters(params, TODAY)).toMatchObject({ from, to, areaId: null, after: null });
  });

  test("al pasar de página conserva los filtros y no lleva nombres", () => {
    const filters = parseFilters({ desde: "2026-01-01", area: "salud" }, TODAY);
    expect(teamHref("e1", filters, ID)).toBe(
      `/equipos/e1?desde=2026-01-01&hasta=${TODAY}&area=salud&tras=${ID}`,
    );
    expect(teamHref("e1", parseFilters({}, TODAY), null)).toBe("/equipos/e1");
  });
});

describe("mapa de calor", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  test("cada puntaje es más oscuro que el anterior y su número se lee", () => {
    let previous = 1;
    for (let score = 0; score <= 10; score += 1) {
      const { backgroundColor, color } = heatColor(score);
      const [back, text] = [luminance(backgroundColor), luminance(color)];
      expect(back).toBeLessThan(previous);
      const contrast = (Math.max(back, text) + 0.05) / (Math.min(back, text) + 0.05);
      expect(contrast, `puntaje ${score}`).toBeGreaterThanOrEqual(4.5);
      previous = back;
    }
  });
});

const point = (month: string, areaId: string, average: number): TrendPoint => ({
  month,
  areaId,
  average,
  lowest: Math.floor(average) - 1,
  highest: Math.ceil(average) + 1,
  people: 3,
});

const MONTHS = groupByMonth([
  point("2026-09-01", "salud", 4),
  point("2026-09-01", "amor", 6),
  point("2026-10-01", "amor", 6.5),
  point("2026-11-01", "salud", 5.4),
  point("2026-11-01", "amor", 7),
]);

describe("tendencia", () => {
  test("donde falta un mes, la línea se corta", () => {
    const box = { width: 100, height: 50, padding: 5 };
    expect(MONTHS.map(({ month }) => month)).toEqual(["2026-09-01", "2026-10-01", "2026-11-01"]);
    expect(trendSegments(MONTHS, "salud", box).map(({ average }) => average.length)).toEqual([1, 1]);
    const [amor] = trendSegments(MONTHS, "amor", box);
    expect(amor.average).toHaveLength(3);
    expect(amor.highest[0].y).toBeLessThan(amor.average[0].y);
    expect(amor.lowest[0].y).toBeGreaterThan(amor.average[0].y);
  });

  test("con el teclado se recorre mes a mes", async () => {
    render(<TeamTrend months={MONTHS} areaId="salud" />);
    expect(screen.getByRole("img", { name: /^Salud, promedio por mes: 4,0; Sin datos; 5,4$/ })).toBeVisible();
    expect(screen.queryByRole("img", { name: /^Amor/ })).toBeNull();
    expect(screen.getByText("4 a 7 · 3 personas")).toBeVisible();
    const slider = screen.getByRole("slider", { name: "Mes mostrado" });
    expect(slider).toHaveAttribute("aria-valuetext", expect.stringContaining("2026"));
    await userEvent.click(screen.getByText("Ver los datos en una tabla"));
    expect(screen.getAllByRole("row")).toHaveLength(4);
  });
});

test("la rueda promedio escribe un decimal y marca el rango", () => {
  const { container } = render(
    <svg>
      <WheelGraphic
        areas={AREAS}
        scores={{ salud: { current: 6.4, desired: null, goal: null } }}
        ranges={{ salud: { lowest: 3, highest: 9 } }}
        idPrefix="prueba"
      />
    </svg>,
  );
  expect(screen.getByText("6,4")).toBeInTheDocument();
  expect(container.querySelectorAll("[data-range]")).toHaveLength(1);
  expect(container.querySelector("[data-range='3-9'] path")?.getAttribute("d")).not.toContain("NaN");
});
