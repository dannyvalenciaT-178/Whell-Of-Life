import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { requireActiveAccount } from "@/features/auth/account";
import { listWheels } from "@/features/history/queries";
import { AreaLinks } from "@/features/plan/components/area-links";
import { PlanWheel } from "@/features/plan/components/plan-wheel";
import { QuickLog } from "@/features/plan/components/quick-log";
import { getPlanOverview } from "@/features/plan/queries";
import { suggestArea, type Suggestion } from "@/features/plan/suggestion";
import { AREAS } from "@/features/wheel/areas";
import { readWheel } from "@/features/wheel/reading";
import { t } from "@/i18n";
import { today } from "@/i18n/dates";

export const metadata: Metadata = { title: t.plan.metaTitle };

export default function PlanPage() {
  return (
    <PageShell title={t.plan.title} wide>
      <Plan />
    </PageShell>
  );
}

async function Plan() {
  const account = await requireActiveAccount();
  const now = today();
  const [[wheel], { plans, openGoals }] = await Promise.all([
    listWheels(account.id, { limit: 1 }),
    getPlanOverview(account.id, now),
  ]);
  const byArea = new Map(plans.map((plan) => [plan.areaId, plan]));
  const progress = Object.fromEntries(
    plans.flatMap(({ areaId, percent }) => (percent === null ? [] : [[areaId, percent]])),
  );
  const scores = wheel?.scores ?? {};
  const suggestion = plans.length === 0 ? suggestArea(readWheel(AREAS, scores)) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="lg:sticky lg:top-6">
          <h2 className="text-xl font-semibold">{t.plan.wheelTitle}</h2>
          <PlanWheel scores={scores} progress={progress} />
          <p className="text-sm text-muted">{wheel ? t.plan.wheelNote : t.plan.noWheel}</p>
          {!wheel && <TextLink href="/ruedas/nueva">{t.plan.evaluate}</TextLink>}
        </Card>
        <div className="flex flex-col gap-6">
          {suggestion && <StartHere suggestion={suggestion} />}
          <Card>
            <h2 className="mb-4 text-xl font-semibold">{t.plan.quick.title}</h2>
            {openGoals.length === 0 ? (
              <p className="text-muted">{t.plan.quick.empty}</p>
            ) : (
              <QuickLog goals={openGoals} today={now} />
            )}
          </Card>
        </div>
      </div>
      <section aria-labelledby="areas">
        <h2 id="areas" className="mb-4 text-xl font-semibold">
          {t.plan.areas.title}
        </h2>
        <AreaLinks plans={byArea} />
      </section>
    </div>
  );
}

function StartHere({ suggestion: { kind, area } }: { suggestion: Suggestion }) {
  return (
    <Card className="flex flex-col items-start gap-3">
      <div>
        <h2 className="text-xl font-semibold">{t.plan.start.title}</h2>
        <p className="mt-1 text-muted">{t.plan.start[kind](area.name)}</p>
      </div>
      <Link href={`/plan/${area.id}`} className={buttonClass()}>
        {t.plan.start.action(area.name)}
      </Link>
    </Card>
  );
}
