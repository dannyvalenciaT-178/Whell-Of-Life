import {
  arcLine,
  bandPath,
  isLowerHalf,
  polar,
  scoreToRadius,
  sectorAt,
  wedgePath,
  type Sector,
} from "@/features/wheel/geometry";
import { getScore, MAX_SCORE, type Area, type Layer, type WheelScores } from "@/features/wheel/types";
import { t } from "@/i18n";

export const WHEEL_SIZE = 400;
export const WHEEL_VIEWBOX = `${-WHEEL_SIZE / 2} ${-WHEEL_SIZE / 2} ${WHEEL_SIZE} ${WHEEL_SIZE}`;
export const DISC_RADIUS = 146;
export const COMPACT_VIEWBOX = `${-DISC_RADIUS - 2} ${-DISC_RADIUS - 2} ${2 * DISC_RADIUS + 4} ${2 * DISC_RADIUS + 4}`;
export const BAND = { inner: 150, outer: 174 };
const PROGRESS_RING = { radius: 152, width: 6, bandInner: 157 };

const INK = "#1b1b1d";
const MUTED = "#5a5a5f";
const RINGS = Array.from({ length: MAX_SCORE }, (_, i) => i + 1);

type ScoreRange = { lowest: number; highest: number };

type WheelGraphicProps = {
  areas: readonly Area[];
  scores: WheelScores;
  idPrefix: string;
  numberLayer?: Layer;
  showDesired?: boolean;
  showGoal?: boolean;
  selectedAreaId?: string;
  compact?: boolean;
  progress?: Readonly<Record<string, number>>;
  ranges?: Readonly<Record<string, ScoreRange>>;
};

export function WheelGraphic({
  areas,
  scores,
  idPrefix,
  numberLayer = "current",
  showDesired = true,
  showGoal = true,
  selectedAreaId,
  compact = false,
  progress,
  ranges,
}: WheelGraphicProps) {
  const bandInner = progress ? PROGRESS_RING.bandInner : BAND.inner;
  const sectors = areas.map((area, index) => ({ area, sector: sectorAt(index, areas.length) }));

  return (
    <g aria-hidden="true">
      {sectors.map(({ area, sector }) => (
        <path
          key={area.id}
          d={wedgePath(sector, DISC_RADIUS)}
          fill={area.color}
          fillOpacity={area.id === selectedAreaId ? 0.2 : 0.09}
        />
      ))}

      {RINGS.map((ring) => (
        <circle
          key={ring}
          r={scoreToRadius(ring, DISC_RADIUS)}
          fill="none"
          stroke={INK}
          strokeOpacity={ring % 5 === 0 ? 0.22 : 0.08}
          strokeWidth={1}
        />
      ))}

      {sectors.map(({ area, sector }) => (
        <path
          key={area.id}
          data-wedge={area.id}
          d={wedgePath(sector, DISC_RADIUS)}
          fill={area.color}
          style={{
            transform: `scale(${(getScore(scores, area.id, "current") ?? 0) / MAX_SCORE})`,
            transformOrigin: "0px 0px",
          }}
          className="transition-transform duration-200 ease-out motion-reduce:transition-none"
        />
      ))}

      {sectors.map(({ area, sector }) => {
        const edge = polar(DISC_RADIUS, sector.start);
        return (
          <line key={area.id} x1={0} y1={0} x2={edge.x} y2={edge.y} stroke="#fff" strokeWidth={2} />
        );
      })}

      {showGoal &&
        sectors.map(({ area, sector }) => (
          <TargetMark
            key={area.id}
            kind="goal"
            score={getScore(scores, area.id, "goal")}
            sector={sector}
          />
        ))}
      {showDesired &&
        sectors.map(({ area, sector }) => (
          <TargetMark
            key={area.id}
            kind="desired"
            score={getScore(scores, area.id, "desired")}
            sector={sector}
          />
        ))}

      {ranges &&
        sectors.map(({ area, sector }) => (
          <RangeMark key={area.id} range={ranges[area.id]} sector={sector} />
        ))}

      {progress &&
        sectors.map(({ area, sector }) => (
          <ProgressArc
            key={area.id}
            percent={progress[area.id]}
            color={area.color}
            sector={sector}
          />
        ))}

      {!compact && sectors.map(({ area, sector }) => {
        const score = getScore(scores, area.id, numberLayer);
        const selected = area.id === selectedAreaId;
        const at = polar((bandInner + BAND.outer) / 2, sector.mid);
        return (
          <g key={area.id}>
            <path
              d={bandPath(sector, bandInner, BAND.outer)}
              fill={area.color}
              fillOpacity={score === null ? 0.1 : 0.24}
              stroke={selected ? INK : "none"}
              strokeWidth={1.5}
            />
            <text
              x={at.x}
              y={at.y}
              dy="0.35em"
              textAnchor="middle"
              fontSize={15}
              fontWeight={700}
              fill={score === null ? MUTED : INK}
            >
              {score === null ? "–" : formatScore(score)}
            </text>
            <SectorName id={`${idPrefix}-${area.id}`} name={area.shortName} sector={sector} />
          </g>
        );
      })}
    </g>
  );
}

function formatScore(score: number): string {
  return Number.isInteger(score) ? String(score) : t.wheel.average(score);
}

function RangeMark({ range, sector }: { range: ScoreRange | undefined; sector: Sector }) {
  if (!range) return null;
  const [inner, outer] = [range.lowest, range.highest].map((score) =>
    Math.max(4, scoreToRadius(score, DISC_RADIUS) - 1),
  );
  const [from, to] = [polar(inner, sector.mid), polar(outer, sector.mid)];
  const cap = (radius: number) => arcLine(radius, sector.mid - 5 / radius, sector.mid + 5 / radius);
  const d = `M${from.x},${from.y}L${to.x},${to.y}${cap(inner)}${cap(outer)}`;
  return (
    <g data-range={`${range.lowest}-${range.highest}`}>
      <path d={d} fill="none" stroke="#fff" strokeWidth={4.5} strokeLinecap="round" />
      <path d={d} fill="none" stroke={INK} strokeWidth={1.75} strokeLinecap="round" />
    </g>
  );
}

type ProgressArcProps = { percent: number | undefined; color: string; sector: Sector };

function ProgressArc({ percent, color, sector }: ProgressArcProps) {
  if (percent === undefined) return null;
  const { radius, width } = PROGRESS_RING;
  const start = sector.start + 0.015;
  const length = sector.end - 0.015 - start;
  return (
    <g data-progress={percent}>
      <path
        d={arcLine(radius, start, start + length)}
        fill="none"
        stroke={color}
        strokeOpacity={0.2}
        strokeWidth={width}
      />
      {percent > 0 && (
        <path
          d={arcLine(radius, start, start + (length * percent) / 100)}
          fill="none"
          stroke={color}
          strokeWidth={width}
        />
      )}
    </g>
  );
}

function SectorName({ id, name, sector }: { id: string; name: string; sector: Sector }) {
  const lower = isLowerHalf(sector.mid);
  const path = lower
    ? arcLine(191, sector.end, sector.start)
    : arcLine(180, sector.start, sector.end);
  return (
    <>
      <path id={id} d={path} fill="none" />
      <text fontSize={12} fontWeight={600} fill={INK}>
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {name}
        </textPath>
      </text>
    </>
  );
}

function TargetMark({
  kind,
  score,
  sector,
}: {
  kind: "desired" | "goal";
  score: number | null;
  sector: Sector;
}) {
  if (score === null) return null;
  const radius = Math.max(4, scoreToRadius(score, DISC_RADIUS) + (kind === "goal" ? -2.5 : 2));
  const inset = Math.min(0.05, (sector.end - sector.start) / 8);
  const d = arcLine(radius, sector.start + inset, sector.end - inset);
  const dot = polar(radius, sector.mid);
  return (
    <g data-mark={kind}>
      <path d={d} fill="none" stroke="#fff" strokeWidth={4.5} />
      <path
        d={d}
        fill="none"
        stroke={INK}
        strokeWidth={2}
        strokeDasharray={kind === "desired" ? "5 3" : undefined}
      />
      {kind === "goal" && (
        <circle cx={dot.x} cy={dot.y} r={4.5} fill={INK} stroke="#fff" strokeWidth={1.5} />
      )}
    </g>
  );
}
