import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { AccountForm } from "@/features/admin/components/account-form";
import { requireAdmin } from "@/features/auth/account";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.admin.create.title };

export default function NewAccountPage() {
  return (
    <PageShell title={t.admin.create.title} lead={t.admin.create.lead}>
      <NewAccount />
    </PageShell>
  );
}

async function NewAccount() {
  await requireAdmin();
  return (
    <>
      <Card>
        <AccountForm />
      </Card>
      <TextLink href="/admin?estado=active" className="mt-6">
        {t.admin.create.back}
      </TextLink>
    </>
  );
}
