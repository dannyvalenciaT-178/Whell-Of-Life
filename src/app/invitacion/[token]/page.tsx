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
import { countShared, getInvitationTeam } from "@/features/teams/queries";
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
  const text = t.account.invitation;
  const team = token ? await getInvitationTeam(token, account?.id ?? null) : null;

  if (team?.joined) {
    return (
      <>
        <Notice>{text.alreadyMember(team.name)}</Notice>
        <TextLink href="/equipos" className="mt-4">
          {text.goToTeams}
        </TextLink>
      </>
    );
  }

  const state = token ? await getInvitationState(token) : "unknown";
  if (account?.status === "active" && !team && (state === "valid" || state === "used_up")) {
    return (
      <>
        <Notice>{text.alreadyActive}</Notice>
        <TextLink href="/ruedas" className="mt-4">
          {t.nav.wheels}
        </TextLink>
      </>
    );
  }

  if (!token || state !== "valid") {
    return (
      <Notice tone="error" title={text.states[state === "valid" ? "unknown" : state]}>
        {text.askAnother}
      </Notice>
    );
  }

  const about = team && (
    <div className="flex flex-col gap-2">
      <p className="font-medium wrap-anywhere">{text.team(team.name, team.coaches)}</p>
      <p>{text.teamPrivacy}</p>
    </div>
  );

  if (account) {
    const shared = team && account.status === "active" ? await countShared(account.id) : null;
    return (
      <Card className="flex flex-col gap-4">
        {about}
        {shared && shared.wheels + shared.plans > 0 && <Notice>{text.teamShared}</Notice>}
        <p className="wrap-anywhere">{text.leadSignedIn(account.email)}</p>
        <AcceptInvitation
          token={token}
          label={team ? text.join : text.accept}
          next={team ? "/equipos" : "/ruedas"}
        />
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      {error && <Notice tone="error">{t.account.signIn.badLink}</Notice>}
      {about}
      <p>{text.lead}</p>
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
