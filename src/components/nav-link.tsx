"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export const NAV_LINK =
  "inline-flex min-h-11 items-center text-sm font-medium underline-offset-8 hover:underline";

type NavLinkProps = { href: string; label: string; shortLabel?: string };

export function NavLink({ href, label, shortLabel }: NavLinkProps) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(NAV_LINK, active && "underline decoration-2")}
    >
      {shortLabel ? (
        <>
          <span className="sm:hidden">{shortLabel}</span>
          <span className="max-sm:hidden">{label}</span>
        </>
      ) : (
        label
      )}
    </Link>
  );
}
