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
              <li
                key={invitation.id}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-semibold wrap-anywhere">{invitation.email ?? text.anyone}</p>
                  <p className="text-sm text-muted">
                    {[
                      text.states[invitation.state],
                      text.uses(invitation.usedCount, invitation.maxUses),
                      text.until(formatDate(invitation.expiresAt)),
                    ].join(" · ")}
                  </p>
                </div>
                {invitation.state === "valid" && (
                  <RevokeInvitation
                    id={invitation.id}
                    target={invitation.email ?? text.anyone.toLowerCase()}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
