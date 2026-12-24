import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { getAccount, type Account } from "@/features/auth/account";
import { AccountMenu } from "@/features/auth/components/account-menu";
import { COOKIE_PREFIX } from "@/features/auth/cookie";
import { t } from "@/i18n";
import { NAV_LINK, NavLink } from "./nav-link";

const NAV = "flex items-center gap-2.5 min-[360px]:gap-3 sm:gap-5";

const VISITOR = [
  { href: "/rueda", label: t.nav.evaluate },
  { href: "/ingresar", label: t.nav.signIn },
] as const;

const MEMBER = [
  { href: "/ruedas", label: t.nav.member.wheels },
  { href: "/plan", label: t.nav.member.plan },
  { href: "/equipos", label: t.nav.member.teams },
] as const;

export async function SessionNav() {
  const cookie = getSessionCookie(await headers(), { cookiePrefix: COOKIE_PREFIX });
  if (!cookie) return <VisitorNav />;
  return (
    <Suspense fallback={<MemberNav />}>
      <AccountNav />
    </Suspense>
  );
}

async function AccountNav() {
  const account = await getAccount().catch((error: unknown) => {
    console.error(error);
    return undefined;
  });
  return account === null ? <VisitorNav /> : <MemberNav account={account} />;
}

export function VisitorNav() {
  return (
    <nav aria-label={t.nav.main} className={NAV}>
      {VISITOR.map(({ href, label }) => (
        <Link key={href} href={href} className={NAV_LINK}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

function MemberNav({ account }: { account?: Account }) {
  return (
    <div className="flex items-center gap-2.5 min-[360px]:gap-3 sm:gap-5">
      <nav aria-label={t.nav.main} className={NAV}>
        {MEMBER.map((link) => (
          <NavLink key={link.href} {...link} />
        ))}
        {account?.isAdmin && account.status === "active" && (
          <NavLink
            href="/admin"
            label={t.nav.member.admin}
            shortLabel={t.nav.member.adminShort}
          />
        )}
      </nav>
      {account ? (
        <AccountMenu
          id={account.id}
          email={account.email}
          name={account.name}
          paternalSurname={account.paternalSurname}
          maternalSurname={account.maternalSurname}
        />
      ) : (
        <span className="size-11 shrink-0" />
      )}
    </div>
  );
}
