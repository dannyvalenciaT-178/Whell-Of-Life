"use client";

import { useEffect, useId, useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WHEEL_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { AREAS } from "@/features/wheel/areas";
import { getScore, type Area } from "@/features/wheel/types";
import { t } from "@/i18n";
import { formatDate, formatMoment } from "@/i18n/dates";
import { scoreToY, timelineSegments, timelineX, type TimelineBox } from "../timeline";
import type { DatedWheel } from "../types";

const STEP_MS = 1200;
const BOX: TimelineBox = { width: 240, height: 84, padding: 8 };

export function Evolution({ wheels }: { wheels: DatedWheel[] }) {
  const last = wheels.length - 1;
  const [index, setIndex] = useState(last);
  const [playing, setPlaying] = useState(false);
  const sliderId = useId();
  const shown = wheels[index];
  const running = playing && index < last;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setIndex((value) => Math.min(value + 1, last)), STEP_MS);
    return () => clearTimeout(timer);
  }, [running, index, last]);

  function onPlay() {
    if (running) {
      setPlaying(false);
      return;
    }
    if (index === last) setIndex(0);
    setPlaying(true);
  }

  function onSelect(next: number) {
    setPlaying(false);
    setIndex(next);
  }

  return (
    <>
      <Card>
        <svg
          viewBox={WHEEL_VIEWBOX}
          role="img"
          aria-label={t.history.wheelOf(formatDate(shown.takenAt))}
          className="mx-auto w-full max-w-110"
        >
          <WheelGraphic areas={AREAS} scores={shown.scores} idPrefix="evolucion" />
        </svg>
        <div className="mx-auto mt-4 flex max-w-110 flex-col gap-3">
          <p className="text-center font-semibold">{formatMoment(shown.takenAt)}</p>
          <div className="flex items-center gap-4">
            <Button onClick={onPlay} className="min-w-28">
              {running ? t.history.evolution.pause : t.history.evolution.play}
            </Button>
            <label htmlFor={sliderId} className="sr-only">
              {t.history.evolution.moment}
            </label>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={last}
              step={1}
              value={index}
              aria-valuetext={formatMoment(shown.takenAt)}
              onChange={(event) => onSelect(Number(event.target.value))}
              className="h-11 min-w-0 grow accent-ink"
            />
            <span className="text-sm whitespace-nowrap text-muted tabular-nums">
              {t.history.evolution.position(index + 1, wheels.length)}
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-semibold">{t.history.evolution.areasTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.history.evolution.areasLead}</p>
        <ul className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((area) => (
            <AreaTimeline
              key={area.id}
              area={area}
              wheels={wheels}
              index={index}
              onSelect={onSelect}
            />
          ))}
        </ul>
        <details className="mt-6">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">
            {t.history.evolution.table}
          </summary>
          <EvolutionTable wheels={wheels} />
        </details>
      </Card>
    </>
  );
}

type AreaTimelineProps = {
  area: Area;
  wheels: readonly DatedWheel[];
  index: number;
  onSelect: (index: number) => void;
};

function AreaTimeline({ area, wheels, index, onSelect }: AreaTimelineProps) {
  const segments = timelineSegments(wheels, area.id, BOX);
  const points = segments.flat();
  const active = points.find((point) => point.index === index);
  const xs = timelineX(
    wheels.map((wheel) => wheel.takenAt.getTime()),
    BOX,
  );
  const values = wheels
    .map((wheel) => getScore(wheel.scores, area.id, "current") ?? t.wheel.unscored.toLowerCase())
    .join(", ");

  function onClick(event: MouseEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * BOX.width;
    const distances = xs.map((candidate) => Math.abs(candidate - x));
    onSelect(distances.indexOf(Math.min(...distances)));
  }

  return (
    <li>
      <p className="flex justify-between gap-2 text-sm">
        <span className="font-medium">{area.name}</span>
        <span className="font-semibold tabular-nums">{active?.score ?? "–"}</span>
      </p>
      <svg
        viewBox={`0 0 ${BOX.width} ${BOX.height}`}
        role="img"
        aria-label={t.history.evolution.chart(area.name, values)}
        onClick={onClick}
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
        <line x1={xs[index]} x2={xs[index]} y1={0} y2={BOX.height} stroke="#8a8a86" />
        {segments.map((segment) => (
          <polyline
            key={segment[0].index}
            points={segment.map((point) => `${point.x},${point.y}`).join(" ")}
            fill="none"
            stroke={area.color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {segments
          .filter((segment) => segment.length === 1)
          .map(([point]) => (
            <circle key={point.index} cx={point.x} cy={point.y} r={3} fill={area.color} />
          ))}
        {active && (
          <circle
            cx={active.x}
            cy={active.y}
            r={5}
            fill={area.color}
            stroke="#fff"
            strokeWidth={2}
          />
        )}
      </svg>
    </li>
  );
}

function EvolutionTable({ wheels }: { wheels: readonly DatedWheel[] }) {
  return (
    <div tabIndex={0} role="region" aria-label={t.history.evolution.table} className="overflow-x-auto">
      <table className="text-sm">
        <thead>
          <tr className="border-b border-control align-bottom">
            <th scope="col" className="py-2 pr-4 text-left font-medium">
              {t.history.evolution.date}
            </th>
            {AREAS.map((area) => (
              <th key={area.id} scope="col" className="px-2 py-2 text-right font-medium">
                {area.shortName}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {wheels.map((wheel) => (
            <tr key={wheel.id} className="border-b border-line last:border-0">
              <th scope="row" className="py-2 pr-4 text-left font-normal whitespace-nowrap">
                {formatMoment(wheel.takenAt)}
              </th>
              {AREAS.map((area) => (
                <td key={area.id} className="px-2 py-2 text-right tabular-nums">
                  {getScore(wheel.scores, area.id, "current") ?? "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
