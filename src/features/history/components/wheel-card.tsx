import Link from "next/link";
import { COMPACT_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { AREAS } from "@/features/wheel/areas";
import { countScored } from "@/features/wheel/types";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import { cn } from "@/lib/cn";
import type { SavedWheel } from "../types";

type WheelCardProps = { wheel: SavedWheel; href?: string; isCurrent?: boolean; showTag?: boolean };

export function WheelCard({
  wheel,
  href = `/ruedas/${wheel.id}`,
  isCurrent = false,
  showTag = true,
}: WheelCardProps) {
  return (
    <Link
      href={href}
      aria-current={isCurrent ? "true" : undefined}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-surface p-4",
        isCurrent ? "border-ink" : "border-line hover:border-control",
      )}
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
        {showTag && wheel.shared && (
          <span className="block text-sm font-medium">{t.sharing.tag}</span>
        )}
      </span>
    </Link>
  );
}
