import { Card } from "@/components/ui/card";
import { AreaName } from "@/components/wheel/area-name";
import { WHEEL_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { AREAS } from "@/features/wheel/areas";
import { EMPTY_SCORES } from "@/features/wheel/types";
import { t } from "@/i18n";
import type { AreaSummary } from "../types";

type AverageWheelProps = {
  summary: readonly AreaSummary[];
  sharing: number;
  total: number;
  selectedAreaId: string | null;
};

export function AverageWheel({ summary, sharing, total, selectedAreaId }: AverageWheelProps) {
  const text = t.teams.average;
  const byArea = Object.fromEntries(summary.map((area) => [area.areaId, area]));
  const scores = Object.fromEntries(
    summary.map(({ areaId, average }) => [areaId, { ...EMPTY_SCORES, current: average }]),
  );

  return (
    <Card>
      <h2 className="text-xl font-semibold">{text.title}</h2>
      <p className="mt-1 text-sm text-muted">
        {summary.length ? text.lead(sharing, total) : text.none}
      </p>
      {summary.length > 0 && (
        <div className="mt-4 grid items-center gap-6 md:grid-cols-2">
          <div>
            <svg
              viewBox={WHEEL_VIEWBOX}
              role="img"
              aria-label={text.chart}
              className="mx-auto w-full max-w-110"
            >
              <WheelGraphic
                areas={AREAS}
                scores={scores}
                idPrefix="equipo"
                ranges={byArea}
                selectedAreaId={selectedAreaId ?? undefined}
              />
            </svg>
            <p className="text-center text-sm text-muted">{text.note}</p>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-control text-right align-bottom">
                <th scope="col" className="py-2 pr-1 sm:pr-2 text-left font-medium">
                  {text.areaColumn}
                </th>
                <th scope="col" className="px-1 py-2 sm:px-2 font-medium">
                  {text.averageColumn}
                </th>
                <th scope="col" className="px-1 py-2 sm:px-2 font-medium">
                  {text.rangeColumn}
                </th>
                <th scope="col" className="py-2 pl-1 sm:pl-2 font-medium">
                  {text.peopleColumn}
                </th>
              </tr>
            </thead>
            <tbody>
              {AREAS.map(({ id, name }) => {
                const area = byArea[id];
                return (
                  <tr
                    key={id}
                    className="border-b border-line text-right tabular-nums last:border-0"
                  >
                    <th
                      scope="row"
                      className={`py-2 pr-1 sm:pr-2 text-left ${id === selectedAreaId ? "font-semibold" : "font-normal"}`}
                    >
                      <AreaName>{name}</AreaName>
                    </th>
                    <td className="px-1 py-2 sm:px-2 font-semibold">
                      {area ? t.wheel.average(area.average) : "–"}
                    </td>
                    <td className="px-1 py-2 sm:px-2 whitespace-nowrap">
                      {area ? text.range(area.lowest, area.highest) : "–"}
                    </td>
                    <td className="py-2 pl-1 sm:pl-2">{area?.people ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
