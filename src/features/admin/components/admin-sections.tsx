import { Tabs } from "@/components/ui/tabs";
import { t } from "@/i18n";

export function AdminSections({ current }: { current: "accounts" | "invitations" }) {
  return (
    <Tabs
      label={t.admin.nav}
      tabs={[
        { href: "/admin", label: t.admin.accountsTab, active: current === "accounts" },
        {
          href: "/admin/invitaciones",
          label: t.admin.invitationsTab,
          active: current === "invitations",
        },
      ]}
    />
  );
}
