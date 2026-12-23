"use client";

import { useId, useState, type MouseEvent } from "react";
import { Card } from "@/components/ui/card";
import { scoreToY, timelineX, type TimelineBox } from "@/features/history/timeline";
import { AREAS } from "@/features/wheel/areas";
import type { Area } from "@/features/wheel/types";
import { t } from "@/i18n";
import { formatMonthAndYear } from "@/i18n/dates";
import { trendSegments, type TrendMonth } from "../trend";

const BOX: TimelineBox = { width: 240, height: 84, padding: 8 };

type TeamTrendProps = { months: TrendMonth[]; areaId: string | null };

export function TeamTrend({ months, areaId }: TeamTrendProps) {
  const last = months.length - 1;
  const [index, setIndex] = useState(last);
  const sliderId = useId();
  const text = t.teams.trend;
  const areas = areaId ? AREAS.filter((area) => area.id === areaId) : AREAS;
  const shownMonth = formatMonthAndYear(months[index].month);

  return (
    <Card>
      <h2 className="text-xl font-semibold">{text.title}</h2>
      <p className="mt-1 text-sm text-muted">{text.lead}</p>
      {months.length > 1 && (
        <div className="mt-4 flex items-center gap-4 sm:max-w-md">
          <label htmlFor={sliderId} className="sr-only">
            {text.moment}
          </label>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={last}
            step={1}
            value={index}
            aria-valuetext={shownMonth}
            onChange={(event) => setIndex(Number(event.target.value))}
            className="h-11 min-w-0 grow accent-ink"
          />
          <span aria-hidden="true" className="w-24 text-sm font-medium">
            {shownMonth}
          </span>
        </div>
      )}
      <ul className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {areas.map((area) => (
          <AreaTrend
            key={area.id}
            area={area}
            months={months}
            index={index}
            onSelect={setIndex}
          />
        ))}
      </ul>
      <details className="mt-6">
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">
          {text.table}
        </summary>
        <TrendTable months={months} areas={areas} />
      </details>
    </Card>
  );
}

type AreaTrendProps = {
  area: Area;
  months: readonly TrendMonth[];
  index: number;
  onSelect: (index: number) => void;
};

function AreaTrend({ area, months, index, onSelect }: AreaTrendProps) {
  const text = t.teams.trend;
  const segments = trendSegments(months, area.id, BOX);
  const xs = timelineX(
    months.map(({ month }) => Date.parse(month)),
    BOX,
  );
  const shown = months[index].areas[area.id];
  const values = months.map(({ areas }) => {
    const summary = areas[area.id];
    return summary ? t.wheel.average(summary.average) : text.noData;
  });

  function onPointer(event: MouseEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * BOX.width;
    const distances = xs.map((candidate) => Math.abs(candidate - x));
    onSelect(distances.indexOf(Math.min(...distances)));
  }

  return (
    <li>
      <p className="flex justify-between gap-2 text-sm">
        <span className="font-medium">{area.name}</span>
        <span className="font-semibold tabular-nums">
          {shown ? t.wheel.average(shown.average) : "–"}
        </span>
      </p>
      <svg
        viewBox={`0 0 ${BOX.width} ${BOX.height}`}
        role="img"
        aria-label={text.chart(area.name, values.join("; "))}
        onMouseMove={onPointer}
        onClick={onPointer}
        className="mt-1 w-full cursor-pointer"
      >
        {[0, 5, 10].map((score) => (
          <line
            key={score}
            x1={0}
            x2={BOX.width}
            y1={scoreToY(score, BOX)}
            y2={scoreToY(score, BOX)}
            stroke="#dededb"
          />
        ))}
        {segments.map(({ lowest, highest }) => (
          <polygon
            key={lowest[0].index}
            points={[...highest, ...lowest.toReversed()]
              .map((point) => `${point.x},${point.y}`)
              .join(" ")}
            fill={area.color}
            fillOpacity={0.15}
          />
        ))}
        <line x1={xs[index]} x2={xs[index]} y1={0} y2={BOX.height} stroke="#8a8a86" />
        {segments.map(({ average }) => (
          <polyline
            key={average[0].index}
            points={average.map((point) => `${point.x},${point.y}`).join(" ")}
            fill="none"
            stroke={area.color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {shown && (
          <circle
            cx={xs[index]}
            cy={scoreToY(shown.average, BOX)}
            r={5}
            fill={area.color}
            stroke="#fff"
            strokeWidth={2}
          />
        )}
      </svg>
      <p className="text-xs text-muted">
        {shown ? text.detail(shown.lowest, shown.highest, shown.people) : text.noData}
      </p>
    </li>
  );
}

type TrendTableProps = { months: readonly TrendMonth[]; areas: readonly Area[] };

function TrendTable({ months, areas }: TrendTableProps) {
  const text = t.teams.trend;
  return (
    <div tabIndex={0} role="region" aria-label={text.table} className="overflow-x-auto">
      <table className="text-sm">
        <thead>
          <tr className="border-b border-control align-bottom">
            <th scope="col" className="py-2 pr-4 text-left font-medium">
              {text.month}
            </th>
            {areas.map((area) => (
              <th key={area.id} scope="col" className="px-2 py-2 text-right font-medium">
                {area.shortName}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {months.map(({ month, areas: summaries }) => (
            <tr key={month} className="border-b border-line last:border-0">
              <th scope="row" className="py-2 pr-4 text-left font-normal whitespace-nowrap">
                {formatMonthAndYear(month)}
              </th>
              {areas.map(({ id }) => (
                <td key={id} className="px-2 py-2 text-right tabular-nums">
                  {summaries[id] ? t.wheel.average(summaries[id].average) : "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
