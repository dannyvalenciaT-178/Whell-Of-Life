import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { getAccount } from "@/features/auth/account";
import { AcceptInvitation } from "@/features/auth/components/accept-invitation";
import { getInvitationState } from "@/features/auth/invitation";
import { parseToken } from "@/features/auth/invitation-token";
import { t } from "@/i18n";

export const metadata: Metadata = {
  title: t.account.invitation.metaTitle,
  robots: { index: false },
  referrer: "no-referrer",
};

type Props = PageProps<"/invitacion/[token]">;

export default function InvitationPage({ params, searchParams }: Props) {
  return (
    <PageShell title={t.account.invitation.title}>
      <Invitation params={params} searchParams={searchParams} />
    </PageShell>
  );
}

async function Invitation({ params, searchParams }: Props) {
  const token = parseToken((await params).token);
  const { error } = await searchParams;
  const account = await getAccount();

  if (account?.status === "active") {
    return (
      <>
        <Notice>{t.account.invitation.alreadyActive}</Notice>
        <TextLink href="/ruedas" className="mt-4">
          {t.nav.wheels}
        </TextLink>
      </>
    );
  }

  const state = token ? await getInvitationState(token) : "unknown";
  if (!token || state !== "valid") {
    return (
      <Notice tone="error" title={t.account.invitation.states[state === "valid" ? "unknown" : state]}>
        {t.account.invitation.askAnother}
      </Notice>
    );
  }

  if (account) {
    return (
      <Card className="flex flex-col gap-4">
        <p className="wrap-anywhere">{t.account.invitation.leadSignedIn(account.email)}</p>
        <AcceptInvitation token={token} />
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      {error && <Notice tone="error">{t.account.signIn.badLink}</Notice>}
      <p>{t.account.invitation.lead}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href={`/registro?invitacion=${token}`} className={buttonClass()}>
          {t.account.signIn.signUp}
        </Link>
        <Link href={`/ingresar?invitacion=${token}`} className={buttonClass("secondary")}>
          {t.account.signUp.signIn}
        </Link>
      </div>
    </Card>
  );
}
