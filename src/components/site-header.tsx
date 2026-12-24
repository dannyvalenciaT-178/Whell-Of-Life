import Link from "next/link";
import { Suspense } from "react";
import { t } from "@/i18n";
import { Logo } from "./logo";
import { SessionNav, VisitorNav } from "./site-nav";

export function SiteHeader() {
  return (
    <header className="group/header border-b border-line bg-surface">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 font-semibold tracking-wide">
          <Logo className="size-7" />
          <span className="max-md:group-has-[[href='/ruedas']]/header:sr-only">{t.brand}</span>
        </Link>
        <Suspense fallback={<VisitorNav />}>
          <SessionNav />
        </Suspense>
      </div>
    </header>
  );
}
