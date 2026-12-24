import type { Metadata } from "next";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { isBlocked, requireAccount } from "@/features/auth/account";
import { AccountNotice } from "@/features/auth/components/account-notice";
import { DeleteAccount } from "@/features/auth/components/delete-account";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { InstallCard } from "@/features/offline/components/install-card";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.account.page.metaTitle };

export default function AccountPage() {
  return (
    <PageShell title={t.account.page.title} wide>
      <AccountContent />
    </PageShell>
  );
}

async function AccountContent() {
  const account = await requireAccount();
  const { data } = t.account.page;

  return (
    <div className="flex flex-col gap-6">
      <div className="min-w-0">
        <p className="text-lg font-semibold">{t.account.page.greeting(account.name)}</p>
        <p className="text-sm text-muted wrap-anywhere">{account.email}</p>
      </div>
      <AccountNotice status={account.status} />
      {!isBlocked(account) && (
        <>
          <Card>
            <h2 className="mb-4 text-xl font-semibold">{t.account.page.profileTitle}</h2>
            <ProfileForm current={account} />
          </Card>
          <InstallCard />
        </>
      )}
      <Card className="flex flex-col items-start gap-4">
        <div>
          <h2 className="text-xl font-semibold">{data.title}</h2>
          <p className="mt-1 text-muted">{data.lead}</p>
          <TextLink href="/privacidad" className="text-sm">
            {t.privacy.title}
          </TextLink>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/cuenta/datos" download className={buttonClass("secondary")}>
            {data.download}
          </a>
          <DeleteAccount userId={account.id} />
        </div>
      </Card>
    </div>
  );
}
