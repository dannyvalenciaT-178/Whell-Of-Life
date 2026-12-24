import type { Metadata } from "next";
import { Contact } from "@/components/contact";
import { FormCard, PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.account.recover.metaTitle };

export default function RecoverPage() {
  return (
    <PageShell title={t.account.recover.title}>
      <FormCard footer={<TextLink href="/ingresar">{t.account.recover.back}</TextLink>}>
        <div className="flex flex-col gap-3">
          <p>{t.account.recover.body}</p>
          <Contact text={t.account.recover.contact} fallback={t.account.recover.contactFallback} />
        </div>
      </FormCard>
    </PageShell>
  );
}
