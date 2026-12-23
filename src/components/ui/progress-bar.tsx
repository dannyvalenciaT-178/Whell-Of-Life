import { t } from "@/i18n";

type ProgressBarProps = { label: string; percent: number; color: string };

export function ProgressBar({ label, percent, color }: ProgressBarProps) {
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 min-w-0 grow overflow-hidden rounded-full"
        style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, white)` }}
      >
        <div
          className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${percent}%`, backgroundColor: color }}
        />
      </div>
      <span aria-hidden="true" className="w-12 text-right text-sm font-semibold tabular-nums">
        {t.plan.percent(percent)}
      </span>
    </div>
  );
}
