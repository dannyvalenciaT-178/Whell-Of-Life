import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { AreaName } from "@/components/wheel/area-name";
import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import { formatShortDate } from "@/i18n/dates";
import { heatColor } from "../heat-color";
import { teamHref, type TeamFilters } from "../filters";
import type { HeatmapRow } from "../types";

type HeatmapProps = {
  teamId: string;
  rows: readonly HeatmapRow[];
  next: string | null;
  filters: TeamFilters;
};

export function Heatmap({ teamId, rows, next, filters }: HeatmapProps) {
  const text = t.teams.heatmap;
  const sorted = AREAS.find((area) => area.id === filters.areaId);

  return (
    <Card>
      <h2 className="text-xl font-semibold">{text.title}</h2>
      <p className="mt-1 mb-4 text-sm text-muted">
        {sorted ? text.byArea(sorted.name) : text.byName}
      </p>
      <div
        tabIndex={0}
        role="region"
        aria-label={text.title}
        className="relative overflow-x-auto rounded-lg"
      >
        <table className="w-full border-separate border-spacing-0.5 text-sm">
          <thead>
            <tr className="align-bottom">
              <th scope="col" className="sticky left-0 z-10 bg-surface py-2 pr-2 text-left font-medium">
                {text.person}
              </th>
              {AREAS.map((area) => (
                <th
                  key={area.id}
                  scope="col"
                  aria-sort={area.id === sorted?.id ? "ascending" : undefined}
                  className={`min-w-14 py-2 text-center text-xs ${area.id === sorted?.id ? "font-bold underline underline-offset-4" : "font-medium"}`}
                >
                  <AreaName>{area.shortName}</AreaName>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.userId}>
                <th
                  scope="row"
                  className="sticky left-0 z-10 max-w-36 min-w-32 bg-surface pr-2 text-left font-normal sm:max-w-56"
                >
                  <TextLink
                    href={`/equipos/${teamId}/personas/${row.userId}`}
                    className="wrap-anywhere"
                  >
                    {row.name}
                  </TextLink>
                  {row.takenAt && (
                    <span className="block pb-1 text-xs text-muted">
                      {formatShortDate(row.takenAt)}
                    </span>
                  )}
                </th>
                {row.takenAt ? (
                  AREAS.map((area) => <Cell key={area.id} score={row.scores[area.id]} />)
                ) : (
                  <td colSpan={AREAS.length} className="rounded-md bg-canvas px-3 text-muted">
                    {text.nothing}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(next || filters.after) && (
        <div className="mt-3 flex gap-6">
          {filters.after && (
            <TextLink href={teamHref(teamId, filters, null)}>{text.first}</TextLink>
          )}
          {next && <TextLink href={teamHref(teamId, filters, next)}>{text.more}</TextLink>}
        </div>
      )}
    </Card>
  );
}

function Cell({ score }: { score: number | undefined }) {
  if (score === undefined) {
    return (
      <td className="rounded-md border border-line text-center text-muted">
        <span aria-hidden="true">–</span>
        <span className="sr-only">{t.wheel.unscored}</span>
      </td>
    );
  }
  return (
    <td className="rounded-md text-center font-semibold tabular-nums" style={heatColor(score)}>
      {score}
    </td>
  );
}
