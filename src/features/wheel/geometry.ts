import { arc } from "d3-shape";
import { MAX_SCORE } from "./types";


const TAU = Math.PI * 2;

export type Sector = { start: number; end: number; mid: number };

export function sectorAt(index: number, count: number): Sector {
  const size = TAU / count;
  return { start: index * size, end: (index + 1) * size, mid: (index + 0.5) * size };
}

export function polar(radius: number, angle: number): { x: number; y: number } {
  return { x: round(radius * Math.sin(angle)), y: round(-radius * Math.cos(angle)) };
}

export function scoreToRadius(score: number, outerRadius: number): number {
  return (score / MAX_SCORE) * outerRadius;
}

export function pointToScore(x: number, y: number, outerRadius: number): number {
  const score = Math.round((Math.hypot(x, y) / outerRadius) * MAX_SCORE);
  return Math.min(MAX_SCORE, Math.max(0, score));
}

export function pointToSector(x: number, y: number, count: number): number {
  const angle = (Math.atan2(x, -y) + TAU) % TAU;
  return Math.min(count - 1, Math.floor((angle / TAU) * count));
}

const shape = arc<unknown>().digits(3);

export function wedgePath(sector: Sector, radius: number): string {
  return (
    shape
      .innerRadius(0)
      .outerRadius(radius)
      .startAngle(sector.start)
      .endAngle(sector.end)
      .padAngle(0)
      .cornerRadius(0)(null) ?? ""
  );
}

export function bandPath(sector: Sector, inner: number, outer: number): string {
  return (
    shape
      .innerRadius(inner)
      .outerRadius(outer)
      .startAngle(sector.start)
      .endAngle(sector.end)
      .padAngle(0.02)
      .cornerRadius(5)(null) ?? ""
  );
}

export function arcLine(radius: number, start: number, end: number): string {
  const from = polar(radius, start);
  const to = polar(radius, end);
  const large = Math.abs(end - start) > Math.PI ? 1 : 0;
  const sweep = end > start ? 1 : 0;
  return `M${from.x},${from.y}A${radius},${radius},0,${large},${sweep},${to.x},${to.y}`;
}

export function isLowerHalf(angle: number): boolean {
  return Math.cos(angle) < -1e-9;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000 + 0;
}
