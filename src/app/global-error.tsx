"use client";

import { t } from "@/i18n";
import ErrorPage from "./error";
import "./globals.css";

type GlobalErrorProps = { error: Error & { digest?: string } };

export default function GlobalError({ error }: GlobalErrorProps) {
  return (
    <html lang="es">
      <body>
        <title>{t.failure.title}</title>
        <main>
          <ErrorPage error={error} />
        </main>
      </body>
    </html>
  );
}
