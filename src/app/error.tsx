"use client";

import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

type ErrorPageProps = { error: Error & { digest?: string } };

export default function ErrorPage({ error }: ErrorPageProps) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-20 text-center sm:px-6">
      <h1 className="text-3xl font-semibold">{t.failure.title}</h1>
      <p className="mt-2 text-muted">{t.failure.body}</p>
      {error.digest && (
        <p className="mt-2 text-sm text-muted">{t.failure.code(error.digest)}</p>
      )}
      <Button className="mt-6" onClick={() => window.location.reload()}>
        {t.failure.retry}
      </Button>
    </div>
  );
}
