import type { Metadata } from "next";
import { Notice } from "@/components/ui/notice";
import { FormCard, PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { ResetForm } from "@/features/auth/components/reset-form";
import { findPasswordLinkOwner } from "@/features/auth/password-link";
import { t } from "@/i18n";

export const metadata: Metadata = {
  title: t.account.reset.metaTitle,
  robots: { index: false },
  referrer: "no-referrer",
};

type Props = PageProps<"/restablecer">;

export default function ResetPage({ searchParams }: Props) {
  return (
    <PageShell title={t.account.reset.title}>
      <Reset searchParams={searchParams} />
    </PageShell>
  );
}

async function Reset({ searchParams }: Pick<Props, "searchParams">) {
  const { token } = await searchParams;
  const owner = await findPasswordLinkOwner(token);
  if (typeof token !== "string" || !owner) {
    return (
      <>
        <Notice tone="error" title={t.account.reset.badLinkTitle}>
          {t.account.reset.badLinkBody}
        </Notice>
        <TextLink href="/recuperar" className="mt-4">
          {t.account.reset.again}
        </TextLink>
      </>
    );
  }
  return (
    <FormCard>
      <ResetForm token={token} email={owner.email} needsConsent={!owner.privacyVersion} />
    </FormCard>
  );
}
