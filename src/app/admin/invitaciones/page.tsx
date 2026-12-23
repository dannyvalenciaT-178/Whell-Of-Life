import type { Metadata } from "next";
import { PageShell } from "@/components/ui/page";
import { AdminSections } from "@/features/admin/components/admin-sections";
import { requireAdmin } from "@/features/auth/account";
import { InvitationPanel } from "@/features/invitations/components/invitation-panel";
import { listInvitations } from "@/features/invitations/queries";
import { t } from "@/i18n";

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
  const invitations = await listInvitations(admin.id, null);

  return (
    <div className="flex flex-col gap-6">
      <AdminSections current="invitations" />
      <InvitationPanel
        teamId={null}
        lead={t.admin.invitationsLead}
        invitations={invitations}
      />
    </div>
  );
}
