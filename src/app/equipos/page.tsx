import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { requireActiveAccount } from "@/features/auth/account";
import { RestoreTeam } from "@/features/teams/components/team-buttons";
import { NewTeam } from "@/features/teams/components/team-form";
import { listTeams } from "@/features/teams/queries";
import type { Team } from "@/features/teams/types";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.teams.metaTitle };

export default function TeamsPage() {
  return (
    <PageShell title={t.teams.title} wide>
      <Teams />
    </PageShell>
  );
}

async function Teams() {
  const account = await requireActiveAccount();
  const teams = await listTeams(account.id);
  const isCoach = account.role === "coach";

  return (
    <div className="flex flex-col gap-8">
      {teams.length === 0 && (
        <p className="text-muted">{isCoach ? t.teams.noneAsCoach : t.teams.none}</p>
      )}
      {isCoach && <NewTeam />}
      <TeamList title={t.teams.guiding} teams={teams.filter((team) => team.role === "coach")} />
      <TeamList title={t.teams.joined} teams={teams.filter((team) => team.role === "member")} />
    </div>
  );
}

function TeamList({ title, teams }: { title: string; teams: readonly Team[] }) {
  if (teams.length === 0) return null;
  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {teams.map((team) => (
          <li key={team.id}>
            <Card className="flex h-full flex-col items-start gap-1">
              {team.archived ? (
                <p className="font-semibold wrap-anywhere">{team.name}</p>
              ) : (
                <TextLink href={`/equipos/${team.id}`} className="wrap-anywhere">
                  {team.name}
                </TextLink>
              )}
              {team.description && <p className="wrap-anywhere">{team.description}</p>}
              <p className="text-sm text-muted">
                {[
                  team.archived && t.teams.archivedTag,
                  team.people === null
                    ? t.teams.coachedBy(team.coaches)
                    : t.teams.people(team.people),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {team.archived && <RestoreTeam id={team.id} name={team.name} />}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
