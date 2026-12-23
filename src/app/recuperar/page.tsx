import type { Metadata } from "next";
import { FormCard, PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { RecoverForm } from "@/features/auth/components/recover-form";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.account.recover.metaTitle };

export default function RecoverPage() {
  return (
    <PageShell title={t.account.recover.title} lead={t.account.recover.lead}>
      <FormCard footer={<TextLink href="/ingresar">{t.account.recover.back}</TextLink>}>
        <RecoverForm />
      </FormCard>
    </PageShell>
  );
}
