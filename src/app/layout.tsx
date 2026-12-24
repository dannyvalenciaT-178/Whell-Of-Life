import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { OfflineSupport } from "@/features/offline/components/offline-support";
import { t } from "@/i18n";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: t.meta.title, template: `%s · ${t.brand}` },
  description: t.meta.description,
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#contenido"
          className="sr-only z-10 rounded-full bg-ink px-5 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {t.nav.skip}
        </a>
        <SiteHeader />
        <main id="contenido" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
            <p>{t.footer.note}</p>
            <Link
              href="/privacidad"
              className="inline-flex min-h-11 shrink-0 items-center underline underline-offset-4"
            >
              {t.privacy.title}
            </Link>
          </div>
        </footer>
        <OfflineSupport />
      </body>
    </html>
  );
}
