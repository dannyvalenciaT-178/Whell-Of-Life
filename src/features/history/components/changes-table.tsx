import { AreaName } from "@/components/wheel/area-name";
import { t } from "@/i18n";
import type { AreaChange } from "../changes";

const SHORT = {
  up: (size: number) => `▲ ${size}`,
  down: (size: number) => `▼ ${size}`,
  same: () => "=",
} as const;

export function ChangeValue({ delta }: { delta: number | null }) {
  if (delta === null) {
    return (
      <span className="text-muted">
        <span aria-hidden="true">–</span>
        <span className="sr-only">{t.history.changes.onlyOne}</span>
      </span>
    );
  }
  const direction = delta > 0 ? "up" : delta < 0 ? "down" : "same";
  return (
    <span className="whitespace-nowrap tabular-nums">
      <span aria-hidden="true">{SHORT[direction](Math.abs(delta))}</span>
      <span className="sr-only">
        {direction === "same"
          ? t.history.changes.same
          : t.history.changes[direction](Math.abs(delta))}
      </span>
    </span>
  );
}

type ChangesTableProps = {
  changes: readonly AreaChange[];
  beforeLabel: string;
  afterLabel: string;
};

export function ChangesTable({ changes, beforeLabel, afterLabel }: ChangesTableProps) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-control text-left align-bottom">
          <th scope="col" className="py-2 pr-1 sm:pr-2 font-medium">
            {t.history.compare.area}
          </th>
          <th scope="col" className="px-1 py-2 sm:px-2 text-right font-medium">
            {beforeLabel}
          </th>
          <th scope="col" className="px-1 py-2 sm:px-2 text-right font-medium">
            {afterLabel}
          </th>
          <th scope="col" className="py-2 pl-1 sm:pl-2 text-right font-medium">
            {t.history.compare.change}
          </th>
        </tr>
      </thead>
      <tbody>
        {changes.map(({ area, before, after, delta }) => (
          <tr key={area.id} className="border-b border-line last:border-0">
            <th scope="row" className="py-2 pr-1 sm:pr-2 text-left font-normal">
              <AreaName>{area.name}</AreaName>
            </th>
            <td className="px-1 py-2 sm:px-2 text-right tabular-nums">{before ?? "–"}</td>
            <td className="px-1 py-2 sm:px-2 text-right font-semibold tabular-nums">{after ?? "–"}</td>
            <td className="py-2 pl-1 sm:pl-2 text-right">
              <ChangeValue delta={delta} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
