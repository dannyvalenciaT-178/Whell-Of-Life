import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { requireActiveAccount } from "@/features/auth/account";
import { Alerts } from "@/features/teams/components/alerts";
import { AverageWheel } from "@/features/teams/components/average-wheel";
import { Heatmap } from "@/features/teams/components/heatmap";
import { LeaveTeam } from "@/features/teams/components/team-buttons";
import { TeamFiltersForm } from "@/features/teams/components/team-filters";
import { TeamHeader, TeamPage } from "@/features/teams/components/team-frame";
import { TeamSections } from "@/features/teams/components/team-sections";
import { TeamTrend } from "@/features/teams/components/team-trend";
import { parseFilters } from "@/features/teams/filters";
import { countShared, getTeam, getTeamPanel } from "@/features/teams/queries";
import { groupByMonth } from "@/features/teams/trend";
import type { Team } from "@/features/teams/types";
import { t } from "@/i18n";
import { today } from "@/i18n/dates";

export const metadata: Metadata = { title: t.teams.metaTitle };

type Props = PageProps<"/equipos/[id]">;

export default function TeamDetailPage({ params, searchParams }: Props) {
  return (
    <TeamPage wide>
      <TeamDetail params={params} searchParams={searchParams} />
    </TeamPage>
  );
}

async function TeamDetail({ params, searchParams }: Props) {
  const { id } = await params;
  const account = await requireActiveAccount();
  const team = await getTeam(account.id, id);
  if (!team) notFound();
  if (team.archived) redirect("/equipos");

  return (
    <div className="flex flex-col gap-6">
      <TeamHeader
        back={{ href: "/equipos", label: t.teams.back }}
        title={team.name}
        lead={team.description}
      />
      {team.role === "coach" ? (
        <CoachPanel team={team} userId={account.id} searchParams={searchParams} />
      ) : (
        <Membership team={team} userId={account.id} />
      )}
    </div>
  );
}

type CoachPanelProps = { team: Team; userId: string } & Pick<Props, "searchParams">;

async function CoachPanel({ team, userId, searchParams }: CoachPanelProps) {
  const now = today();
  const filters = parseFilters(await searchParams, now);

  if (!team.people) {
    return (
      <>
        <TeamSections id={team.id} current="panel" />
        <Card className="flex flex-col items-start gap-4">
          <p>{t.teams.noPeople}</p>
          <Link href={`/equipos/${team.id}/ajustes`} className={buttonClass()}>
            {t.teams.invite}
          </Link>
        </Card>
      </>
    );
  }

  const panel = await getTeamPanel(userId, team.id, filters);
  const months = groupByMonth(panel.trend);
  return (
    <>
      <TeamSections id={team.id} current="panel" />
      <Alerts teamId={team.id} alerts={panel.alerts} total={panel.alertsTotal} />
      <TeamFiltersForm teamId={team.id} filters={filters} today={now} />
      <AverageWheel
        summary={panel.summary}
        sharing={panel.sharing}
        total={team.people}
        selectedAreaId={filters.areaId}
      />
      <Heatmap teamId={team.id} rows={panel.heatmap} next={panel.next} filters={filters} />
      {months.length > 0 && (
        <TeamTrend
          key={`${filters.from}-${filters.to}`}
          months={months}
          areaId={filters.areaId}
        />
      )}
    </>
  );
}

async function Membership({ team, userId }: { team: Team; userId: string }) {
  const shared = await countShared(userId);
  const text = t.teams.member;
  return (
    <>
      <p className="font-medium">{t.teams.coachedBy(team.coaches)}</p>
      <Card>
        <h2 className="text-xl font-semibold">{text.sharingTitle}</h2>
        <p className="mt-2">{text.sharing(shared.wheels, shared.plans)}</p>
        <p className="mt-1 text-sm text-muted">{text.how}</p>
        <div className="mt-2 flex gap-6">
          <TextLink href="/ruedas">{t.nav.wheels}</TextLink>
          <TextLink href="/plan">{t.plan.title}</TextLink>
        </div>
      </Card>
      <div>
        <LeaveTeam id={team.id} />
      </div>
    </>
  );
}
