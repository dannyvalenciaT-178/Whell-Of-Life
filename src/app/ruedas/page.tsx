import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { getAccount, isBlocked, type Account } from "@/features/auth/account";
import { AccountNotice } from "@/features/auth/components/account-notice";
import { compareWheels, findImprovement } from "@/features/history/changes";
import { HistorySections } from "@/features/history/components/history-sections";
import { NextStepCard } from "@/features/history/components/next-step-card";
import { WheelCard } from "@/features/history/components/wheel-card";
import { recommendNextStep } from "@/features/history/next-step";
import { getDraft, listWheelsPage } from "@/features/history/queries";
import type { DatedWheel, SavedWheel } from "@/features/history/types";
import { RememberWheel } from "@/features/offline/components/remember-wheel";
import { RecentComments } from "@/features/teams/components/recent-comments";
import { Sharing } from "@/features/teams/components/sharing";
import { getAudience } from "@/features/teams/queries";
import { AREAS } from "@/features/wheel/areas";
import { DeviceWheel } from "@/features/wheel/components/device-wheel";
import { ReadingPanel } from "@/features/wheel/components/reading-panel";
import { readWheel } from "@/features/wheel/reading";
import { countScored } from "@/features/wheel/types";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";

export const metadata: Metadata = { title: t.history.metaTitle };

type Props = PageProps<"/ruedas">;

const cursorSchema = z.object({ desde: z.iso.datetime(), id: z.uuid() });

export default function WheelsPage({ searchParams }: Props) {
  return (
    <PageShell title={t.history.title} wide>
      <Wheels searchParams={searchParams} />
    </PageShell>
  );
}

async function Wheels({ searchParams }: Pick<Props, "searchParams">) {
  const query = await searchParams;
  const account = await getAccount();
  if (!account) redirect("/ingresar");
  if (isBlocked(account)) return <AccountNotice status={account.status} />;

  const parsed = cursorSchema.safeParse(query);
  const cursor = parsed.success
    ? { takenAt: new Date(parsed.data.desde), id: parsed.data.id }
    : null;
  const { wheels, next } = await listWheelsPage(account.id, cursor);
  const isActive = account.status === "active";
  const isEmpty = wheels.length === 0 && !cursor;

  return (
    <div className="flex flex-col gap-6">
      <AccountNotice status={account.status} />
      {!cursor && <RememberWheel userId={account.id} wheel={toRemember(wheels[0])} />}
      {isActive && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <HistorySections current="history" />
          <Link href="/ruedas/nueva" className={buttonClass()}>
            {t.history.newWheel}
          </Link>
        </div>
      )}
      {!cursor && isActive && <DraftCard account={account} />}
      {!cursor && (isActive || isEmpty) && (
        <DeviceWheel startAt={isEmpty ? (isActive ? "/ruedas/nueva" : "/rueda") : null} />
      )}
      {!cursor && isActive && <RecentComments userId={account.id} />}
      {!cursor && wheels.length > 0 && (
        <Summary
          latest={wheels[0]}
          previous={wheels[1] ?? null}
          canPlan={isActive}
          audience={isActive ? await getAudience(account.id) : null}
        />
      )}

      {wheels.length > 0 && (
        <section aria-labelledby="historial">
          <h2 id="historial" className="mb-4 text-xl font-semibold">
            {t.history.listTitle}
          </h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {wheels.map((wheel) => (
              <li key={wheel.id}>
                <WheelCard wheel={wheel} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex gap-6">
        {cursor && <TextLink href="/ruedas">{t.history.first}</TextLink>}
        {next && (
          <TextLink href={`/ruedas?desde=${next.takenAt.toISOString()}&id=${next.id}`}>
            {t.history.more}
          </TextLink>
        )}
      </div>
    </div>
  );
}

function toRemember(wheel: SavedWheel | undefined) {
  return wheel ? { takenAt: wheel.takenAt.getTime(), scores: wheel.scores } : null;
}

async function DraftCard({ account }: { account: Account }) {
  const draft = await getDraft(account.id);
  if (!draft) return null;
  return (
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-semibold">{t.history.draftTitle}</h2>
        <p className="text-sm text-muted">
          {t.history.draftBody(countScored(AREAS, draft.scores), AREAS.length)}
        </p>
      </div>
      <Link href="/ruedas/nueva" className={buttonClass("secondary")}>
        {t.history.draftContinue}
      </Link>
    </Card>
  );
}

type SummaryProps = {
  latest: SavedWheel;
  previous: DatedWheel | null;
  canPlan: boolean;
  audience: string[] | null;
};

function Summary({ latest, previous, canPlan, audience }: SummaryProps) {
  const reading = readWheel(AREAS, latest.scores);
  const improvement =
    previous && findImprovement(compareWheels(AREAS, previous.scores, latest.scores));

  return (
    <Card className="flex flex-col gap-4">
      <ReadingPanel reading={reading} total={AREAS.length} title={t.history.summaryTitle} />
      <p className="text-sm">
        <span className="text-muted">{formatDate(latest.takenAt)}. </span>
        {previous && (
          <>
            {improvement ? (
              <>
                {t.history.changes.improved}:{" "}
                <strong>{t.reading.names(improvement.areas.map((area) => area.name))}</strong> (
                {t.history.changes.up(improvement.size).toLowerCase()}).
              </>
            ) : (
              t.history.changes.none
            )}
          </>
        )}
      </p>
      <NextStepCard
        step={recommendNextStep(reading, latest.takenAt, new Date())}
        canPlan={canPlan}
      />
      {canPlan && (
        <Sharing kind="wheel" id={latest.id} shared={latest.shared} audience={audience} />
      )}
    </Card>
  );
}
