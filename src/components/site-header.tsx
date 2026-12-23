import Link from "next/link";
import { t } from "@/i18n";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 font-semibold tracking-wide">
          <Logo className="size-7" />
          {t.brand}
        </Link>
        <nav aria-label={t.nav.main}>
          <Link
            href="/rueda"
            className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
          >
            {t.nav.evaluate}
          </Link>
        </nav>
      </div>
    </header>
  );
}
