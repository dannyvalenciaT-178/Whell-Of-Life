import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { requireActiveAccount } from "@/features/auth/account";
import { compareWheels } from "@/features/history/changes";
import { ChangesTable } from "@/features/history/components/changes-table";
import { WheelCard } from "@/features/history/components/wheel-card";
import { SharedPlan } from "@/features/plan/components/shared-plan";
import { CommentForm } from "@/features/teams/components/comment-form";
import { CommentList } from "@/features/teams/components/comment-list";
import { RemovePerson } from "@/features/teams/components/team-buttons";
import { TeamHeader, TeamPage } from "@/features/teams/components/team-frame";
import { getTeam, getTeamPerson } from "@/features/teams/queries";
import { AREAS } from "@/features/wheel/areas";
import { ReadingPanel } from "@/features/wheel/components/reading-panel";
import { WheelSummary } from "@/features/wheel/components/wheel-summary";
import { readWheel } from "@/features/wheel/reading";
import { t } from "@/i18n";
import { formatDate, formatMoment, today } from "@/i18n/dates";

export const metadata: Metadata = { title: t.teams.person.metaTitle };

type Props = PageProps<"/equipos/[id]/personas/[persona]">;

const query = z.object({
  rueda: z.uuid().optional().catch(undefined),
  desde: z.iso.datetime().optional().catch(undefined),
  id: z.uuid().optional().catch(undefined),
});

export default function TeamPersonPage({ params, searchParams }: Props) {
  return (
    <TeamPage>
      <TeamPerson params={params} searchParams={searchParams} />
    </TeamPage>
  );
}

async function TeamPerson({ params, searchParams }: Props) {
  const { id: teamId, persona } = await params;
  const { rueda, desde, id } = query.parse(await searchParams);
  const account = await requireActiveAccount();
  const team = await getTeam(account.id, teamId);
  if (!team || team.role !== "coach" || team.archived || !z.uuid().safeParse(persona).success) {
    notFound();
  }
  const person = await getTeamPerson(account.id, team.id, persona, {
    wheelId: rueda ?? null,
    cursor: desde && id ? { takenAt: new Date(desde), id } : null,
  });
  if (!person) notFound();
  const { shown, history, next, plans } = person;
  const text = t.teams.person;
  const base = `/equipos/${team.id}/personas/${persona}`;

  return (
    <div className="flex flex-col gap-6">
      <TeamHeader
        back={{ href: `/equipos/${team.id}`, label: text.back(team.name) }}
        title={person.name}
        lead={text.since(formatDate(person.joinedAt))}
      />

      {!shown ? (
        <Card>
          <p>{text.noWheels}</p>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-6">
            <div>
              <h2 className="text-xl font-semibold">{text.wheel}</h2>
              <p className="text-sm text-muted">{formatMoment(shown.wheel.takenAt)}</p>
            </div>
            <WheelSummary
              scores={shown.wheel.scores}
              label={t.history.wheelOf(formatDate(shown.wheel.takenAt))}
              idPrefix="integrante"
            />
            <section className="flex flex-col gap-4 border-t border-line pt-6">
              <h3 className="text-lg font-semibold">{t.comments.title}</h3>
              {shown.comments.length > 0 && <CommentList comments={shown.comments} showArea />}
              <CommentForm key={shown.wheel.id} target={{ wheelId: shown.wheel.id }} />
            </section>
          </Card>
          <Card>
            <ReadingPanel
              reading={readWheel(AREAS, shown.wheel.scores)}
              total={AREAS.length}
              title={text.reading}
            />
          </Card>
          {shown.previous && (
            <Card>
              <h2 className="text-xl font-semibold">{t.history.detail.changesTitle}</h2>
              <p className="mt-1 mb-4 text-sm text-muted">
                {t.history.detail.changesSince(formatDate(shown.previous.takenAt))}
              </p>
              <ChangesTable
                changes={compareWheels(AREAS, shown.previous.scores, shown.wheel.scores)}
                beforeLabel={t.history.compare.before}
                afterLabel={t.history.compare.after}
              />
            </Card>
          )}
          {(history.length > 1 || desde) && (
            <section aria-labelledby="compartidas">
              <h2 id="compartidas" className="mb-4 text-xl font-semibold">
                {text.history}
              </h2>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {history.map((wheel) => (
                  <li key={wheel.id}>
                    <WheelCard
                      wheel={wheel}
                      href={`${base}?rueda=${wheel.id}`}
                      isCurrent={wheel.id === shown.wheel.id}
                      showTag={false}
                    />
                  </li>
                ))}
              </ul>
              <div className="flex gap-6">
                {desde && <TextLink href={base}>{t.history.first}</TextLink>}
                {next && (
                  <TextLink href={`${base}?desde=${next.takenAt.toISOString()}&id=${next.id}`}>
                    {t.history.more}
                  </TextLink>
                )}
              </div>
            </section>
          )}
        </>
      )}

      <section aria-labelledby="planes" className="flex flex-col gap-4">
        <h2 id="planes" className="text-xl font-semibold">
          {text.plans}
        </h2>
        {plans.length === 0 && <p className="text-muted">{text.noPlans}</p>}
        {plans.map((plan) => {
          const area = AREAS.find((item) => item.id === plan.areaId);
          return (
            area && (
              <Card key={plan.id} className="flex flex-col gap-6">
                <SharedPlan area={area} plan={plan} today={today()} />
                {plan.comments.length > 0 && <CommentList comments={plan.comments} />}
                <CommentForm target={{ planId: plan.id }} label={t.comments.bodyOnPlan(area.name)} />
              </Card>
            )
          );
        })}
      </section>

      <div>
        <RemovePerson teamId={team.id} userId={persona} />
      </div>
    </div>
  );
}
