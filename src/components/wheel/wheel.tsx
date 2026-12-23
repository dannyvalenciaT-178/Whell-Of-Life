"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { t } from "@/i18n";
import {
  bandPath,
  pointToScore,
  pointToSector,
  sectorAt,
  wedgePath,
} from "@/features/wheel/geometry";
import {
  getScore,
  MAX_SCORE,
  type Area,
  type Layer,
  type Score,
  type WheelScores,
} from "@/features/wheel/types";
import { BAND, DISC_RADIUS, WHEEL_SIZE, WHEEL_VIEWBOX, WheelGraphic } from "./wheel-graphic";

type WheelProps = {
  areas: readonly Area[];
  scores: WheelScores;
  layer: Layer;
  showDesired: boolean;
  showGoal: boolean;
  selectedAreaId: string;
  disabled?: boolean;
  onScore: (areaId: string, score: Score) => void;
  onSelect: (areaId: string) => void;
};

const TEN_WINDOW_MS = 800;

export function Wheel({
  areas,
  scores,
  layer,
  showDesired,
  showGoal,
  selectedAreaId,
  disabled = false,
  onScore,
  onSelect,
}: WheelProps) {
  const idPrefix = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ pointerId: number; areaId: string; score: number } | null>(null);
  const lastOne = useRef<{ areaId: string; at: number } | null>(null);
  const controlsRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const group = controlsRef.current;
    if (!group || disabled) return;
    const keepGesture = (event: TouchEvent) => {
      const onDisc = event.target instanceof Element && event.target.hasAttribute("data-disc");
      if (onDisc && event.touches.length === 1) event.preventDefault();
    };
    group.addEventListener("touchstart", keepGesture, { passive: false });
    return () => group.removeEventListener("touchstart", keepGesture);
  }, [disabled]);

  function locate(event: PointerEvent) {
    const box = svgRef.current!.getBoundingClientRect();
    const scale = WHEEL_SIZE / box.width;
    return {
      x: (event.clientX - box.left) * scale - WHEEL_SIZE / 2,
      y: (event.clientY - box.top) * scale - WHEEL_SIZE / 2,
    };
  }

  function startDrag(event: PointerEvent<SVGPathElement>) {
    if (disabled || drag.current || event.button !== 0) return;
    const { x, y } = locate(event);
    const areaId = areas[pointToSector(x, y, areas.length)].id;
    const score = pointToScore(x, y, DISC_RADIUS);
    drag.current = { pointerId: event.pointerId, areaId, score };
    svgRef.current!.setPointerCapture(event.pointerId);
    onScore(areaId, score);
  }

  function moveDrag(event: PointerEvent) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const { x, y } = locate(event);
    const score = pointToScore(x, y, DISC_RADIUS);
    if (score === current.score) return;
    current.score = score;
    onScore(current.areaId, score);
  }

  function endDrag(event: PointerEvent) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }

  function onKeyDown(event: KeyboardEvent, areaId: string) {
    if (disabled || event.ctrlKey || event.metaKey || event.altKey) return;
    const score = getScore(scores, areaId, layer);
    const one = lastOne.current;
    lastOne.current = null;

    let next: Score;
    if (/^[0-9]$/.test(event.key)) {
      next = Number(event.key);
      const followsOne =
        one !== null && one.areaId === areaId && event.timeStamp - one.at < TEN_WINDOW_MS;
      if (next === 0 && followsOne) next = 10;
      if (next === 1) lastOne.current = { areaId, at: event.timeStamp };
    } else {
      switch (event.key) {
        case "ArrowUp":
        case "ArrowRight":
          next = Math.min(MAX_SCORE, (score ?? 0) + 1);
          break;
        case "ArrowDown":
        case "ArrowLeft":
          next = Math.max(0, (score ?? 0) - 1);
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = MAX_SCORE;
          break;
        case "Delete":
        case "Backspace":
          next = null;
          break;
        default:
          return;
      }
    }
    event.preventDefault();
    if (next !== score) onScore(areaId, next);
  }

  return (
    <div>
      <p id={`${idPrefix}-help`} className="sr-only">
        {t.wheel.instructions}
      </p>
      <svg
        ref={svgRef}
        viewBox={WHEEL_VIEWBOX}
        role="group"
        aria-label={t.wheel.label}
        aria-describedby={`${idPrefix}-help`}
        className="block h-auto w-full select-none"
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <WheelGraphic
          areas={areas}
          scores={scores}
          idPrefix={idPrefix}
          numberLayer={layer}
          showDesired={showDesired}
          showGoal={showGoal}
          selectedAreaId={selectedAreaId}
        />
        <g ref={controlsRef}>
          {areas.map((area, index) => {
            const sector = sectorAt(index, areas.length);
            const score = getScore(scores, area.id, layer);
            return (
              <g
                key={area.id}
                role="slider"
                tabIndex={disabled ? -1 : 0}
                aria-label={t.wheel.sectorLabel(area.name, t.layers[layer].name)}
                aria-orientation="vertical"
                aria-valuemin={0}
                aria-valuemax={MAX_SCORE}
                aria-valuenow={score ?? 0}
                aria-valuetext={score === null ? t.wheel.unscored : t.wheel.scoreText(score)}
                aria-disabled={disabled || undefined}
                className="group outline-none"
                onFocus={() => onSelect(area.id)}
                onKeyDown={(event) => onKeyDown(event, area.id)}
              >
                <path
                  d={wedgePath(sector, DISC_RADIUS)}
                  fill="transparent"
                  data-disc=""
                  className="cursor-pointer"
                  onPointerDown={startDrag}
                />
                <path
                  d={bandPath(sector, BAND.inner, BAND.outer)}
                  fill="transparent"
                  className="cursor-pointer"
                  onClick={() => onSelect(area.id)}
                />
                <path
                  d={wedgePath(sector, BAND.outer + 2)}
                  fill="none"
                  strokeWidth={4}
                  strokeLinejoin="round"
                  className="pointer-events-none stroke-transparent group-focus-visible:stroke-focus"
                />
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
