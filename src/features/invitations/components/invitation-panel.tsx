import { Card } from "@/components/ui/card";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import type { ListedInvitation } from "../queries";
import { InvitationForm } from "./invitation-form";
import { RevokeInvitation } from "./revoke-invitation";

type InvitationPanelProps = {
  teamId: string | null;
  lead: string;
  invitations: readonly ListedInvitation[];
  defaultUses?: number;
};

export function InvitationPanel({ teamId, lead, invitations, defaultUses }: InvitationPanelProps) {
  const text = t.invitations;
  return (
    <>
      <Card>
        <h2 className="text-xl font-semibold">{text.newTitle}</h2>
        <p className="mt-1 mb-4 text-muted">{lead}</p>
        <InvitationForm teamId={teamId} maxUses={defaultUses} />
      </Card>
      <Card>
        <h2 className="mb-4 text-xl font-semibold">{text.listTitle}</h2>
        {invitations.length === 0 ? (
          <p className="text-muted">{text.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {invitations.map((invitation) => (
              <InvitationRow key={invitation.id} invitation={invitation} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function InvitationRow({ invitation }: { invitation: ListedInvitation }) {
  const text = t.invitations;
  const created = formatDate(invitation.createdAt);
  const details = [
    text.states[invitation.state],
    text.uses(invitation.usedCount, invitation.maxUses),
    text.until(formatDate(invitation.expiresAt)),
    invitation.email && text.onlyFor(invitation.email),
  ];
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold">{text.created(created)}</p>
        <p className="text-sm text-muted wrap-anywhere">{details.filter(Boolean).join(" · ")}</p>
      </div>
      {invitation.state === "valid" && <RevokeInvitation id={invitation.id} created={created} />}
    </li>
  );
}
