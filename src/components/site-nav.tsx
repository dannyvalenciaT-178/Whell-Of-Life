import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import Link from "next/link";
import { COOKIE_PREFIX } from "@/features/auth/cookie";
import { t } from "@/i18n";

const VISITOR = [
  { href: "/rueda", label: t.nav.evaluate },
  { href: "/ingresar", label: t.nav.signIn },
] as const;

const MEMBER = [
  { href: "/ruedas", label: t.nav.member.wheels },
  { href: "/plan", label: t.nav.member.plan },
  { href: "/equipos", label: t.nav.member.teams },
  { href: "/cuenta", label: t.nav.member.account },
] as const;

export async function SessionNav() {
  const cookie = getSessionCookie(await headers(), { cookiePrefix: COOKIE_PREFIX });
  return <NavLinks links={cookie ? MEMBER : VISITOR} />;
}

export function VisitorNav() {
  return <NavLinks links={VISITOR} />;
}

function NavLinks({ links }: { links: typeof VISITOR | typeof MEMBER }) {
  return links.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
    >
      {link.label}
    </Link>
  ));
}
