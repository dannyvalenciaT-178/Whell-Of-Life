import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { REPEAT_AFTER_DAYS } from "@/features/history/next-step";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import type { Alert } from "../types";

type AlertsProps = { teamId: string; alerts: readonly Alert[]; total: number };

export function Alerts({ teamId, alerts, total }: AlertsProps) {
  const text = t.teams.alerts;
  const reasons = ({ overdue, isStale, lastWheelAt }: Alert) =>
    [
      overdue > 0 && text.overdue(overdue),
      isStale && (lastWheelAt ? text.stale(formatDate(lastWheelAt)) : text.never),
    ].filter(Boolean);

  return (
    <Card>
      <h2 className="text-xl font-semibold">{text.title}</h2>
      {alerts.length === 0 ? (
        <p className="mt-2 text-muted">{text.none}</p>
      ) : (
        <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
          {alerts.map((alert) => (
            <li key={alert.userId} className="border-b border-line py-1">
              <TextLink
                href={`/equipos/${teamId}/personas/${alert.userId}`}
                className="wrap-anywhere"
              >
                {alert.name}
              </TextLink>
              <span className="block pb-2 text-sm text-muted">{reasons(alert).join(" · ")}</span>
            </li>
          ))}
        </ul>
      )}
      {total > alerts.length && (
        <p className="mt-3 text-sm">{text.more(total - alerts.length)}</p>
      )}
      <p className="mt-3 text-sm text-muted">{text.note(REPEAT_AFTER_DAYS)}</p>
    </Card>
  );
}
