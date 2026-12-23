import Link from "next/link";
import { COMPACT_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { AREAS } from "@/features/wheel/areas";
import { countScored } from "@/features/wheel/types";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import type { DatedWheel } from "../types";

export function WheelCard({ wheel }: { wheel: DatedWheel }) {
  return (
    <Link
      href={`/ruedas/${wheel.id}`}
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-control"
    >
      <svg viewBox={COMPACT_VIEWBOX} aria-hidden="true" className="w-full">
        <WheelGraphic
          compact
          areas={AREAS}
          scores={wheel.scores}
          idPrefix={wheel.id}
          showDesired={false}
          showGoal={false}
        />
      </svg>
      <span>
        <span className="block text-sm font-semibold">{formatDate(wheel.takenAt)}</span>
        <span className="block text-sm text-muted">
          {t.progress.value(countScored(AREAS, wheel.scores), AREAS.length)}
        </span>
      </span>
    </Link>
  );
}
