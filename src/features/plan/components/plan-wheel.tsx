import Link from "next/link";
import { DISC_RADIUS, WHEEL_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { AREAS } from "@/features/wheel/areas";
import { sectorAt, wedgePath } from "@/features/wheel/geometry";
import type { WheelScores } from "@/features/wheel/types";

const TOUCH_RADIUS = DISC_RADIUS + 50;

type PlanWheelProps = { scores: WheelScores; progress: Record<string, number> };

export function PlanWheel({ scores, progress }: PlanWheelProps) {
  return (
    <svg viewBox={WHEEL_VIEWBOX} aria-hidden="true" className="mx-auto w-full max-w-110">
      <WheelGraphic
        areas={AREAS}
        scores={scores}
        idPrefix="plan"
        showDesired={false}
        progress={progress}
      />
      {AREAS.map((area, index) => (
        <Link key={area.id} href={`/plan/${area.id}`} tabIndex={-1}>
          <path
            d={wedgePath(sectorAt(index, AREAS.length), TOUCH_RADIUS)}
            className="fill-transparent hover:fill-ink/5"
          />
        </Link>
      ))}
    </svg>
  );
}
