import Link from "next/link";
import { AreaIcon } from "@/components/wheel/area-icon";
import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import type { PlanSummary } from "../types";

function describe(plan: PlanSummary | undefined): string {
  if (!plan) return t.plan.areas.none;
  if (plan.activities === 0) return t.plan.areas.started;
  return `${t.plan.areas.activities(plan.activities)} · ${t.plan.percent(plan.percent ?? 0)}`;
}

export function AreaLinks({ plans }: { plans: ReadonlyMap<string, PlanSummary> }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {AREAS.map((area) => (
        <li key={area.id}>
          <Link
            href={`/plan/${area.id}`}
            className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 hover:border-control"
          >
            <AreaIcon area={area} />
            <span className="min-w-0">
              <span className="block font-semibold">{area.name}</span>
              <span className="block text-sm text-muted">{describe(plans.get(area.id))}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
