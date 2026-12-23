import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { listInvitations } from "@/features/admin/accounts";
import { InvitationForm } from "@/features/admin/components/invitation-form";
import { RevokeInvitation } from "@/features/admin/components/revoke-invitation";
import { AdminSections } from "@/features/admin/components/admin-sections";
import { requireAdmin } from "@/features/auth/account";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";

export const metadata: Metadata = { title: t.admin.invitationsTab };

export default function InvitationsPage() {
  return (
    <PageShell title={t.admin.title} wide>
      <Invitations />
    </PageShell>
  );
}

async function Invitations() {
  const admin = await requireAdmin();
  const invitations = await listInvitations(admin.id);
  const text = t.admin.invitations;

  return (
    <div className="flex flex-col gap-6">
      <AdminSections current="invitations" />
      <Card>
        <h2 className="text-xl font-semibold">{text.newTitle}</h2>
        <p className="mt-1 mb-4 text-muted">{text.newLead}</p>
        <InvitationForm />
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
    </div>
  );
}
