import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { requireActiveAccount } from "@/features/auth/account";
import { InvitationPanel } from "@/features/invitations/components/invitation-panel";
import { listInvitations } from "@/features/invitations/queries";
import { ArchiveTeam } from "@/features/teams/components/team-buttons";
import { EditTeam } from "@/features/teams/components/team-form";
import { TeamHeader, TeamPage } from "@/features/teams/components/team-frame";
import { TeamSections } from "@/features/teams/components/team-sections";
import { getTeam } from "@/features/teams/queries";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.teams.settings };

const DEFAULT_USES = 20;

type Props = PageProps<"/equipos/[id]/ajustes">;

export default function TeamSettingsPage({ params }: Props) {
  return (
    <TeamPage>
      <Settings params={params} />
    </TeamPage>
  );
}

async function Settings({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const account = await requireActiveAccount();
  const team = await getTeam(account.id, id);
  if (!team || team.role !== "coach" || team.archived) notFound();
  const invitations = await listInvitations(account.id, team.id);

  return (
    <div className="flex flex-col gap-6">
      <TeamHeader back={{ href: "/equipos", label: t.teams.back }} title={team.name} />
      <TeamSections id={team.id} current="settings" />
      <InvitationPanel
        teamId={team.id}
        lead={t.teams.invitationsLead}
        invitations={invitations}
        defaultUses={DEFAULT_USES}
      />
      <Card>
        <EditTeam id={team.id} name={team.name} description={team.description ?? ""} />
      </Card>
      <Card className="flex flex-col items-start gap-4">
        <div>
          <h2 className="text-xl font-semibold">{t.teams.archive.title}</h2>
          <p className="mt-1 text-muted">{t.teams.archive.lead}</p>
        </div>
        <ArchiveTeam id={team.id} />
      </Card>
    </div>
  );
}
