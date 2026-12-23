import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { isBlocked, requireAccount } from "@/features/auth/account";
import { AccountNotice } from "@/features/auth/components/account-notice";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold">{t.account.page.greeting(account.name)}</p>
          <p className="text-sm text-muted wrap-anywhere">{account.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {account.isAdmin && account.status === "active" && (
            <Link href="/admin" className={buttonClass("secondary")}>
              {t.account.page.admin}
            </Link>
          )}
          <SignOutButton userId={account.id} />
        </div>
      </div>
      <AccountNotice status={account.status} />
      {!isBlocked(account) && (
        <Card>
          <h2 className="mb-4 text-xl font-semibold">{t.account.page.profileTitle}</h2>
          <ProfileForm names={account} />
        </Card>
      )}
    </div>
  );
}
