"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import type { ActionResult } from "@/lib/action-result";

type RemoveEntryProps = { label: string; action: () => Promise<ActionResult> };

export function RemoveEntry({ label, action }: RemoveEntryProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onClick = () =>
    startTransition(async () => {
      setError(null);
      const result = await action().catch(() => null);
      if (!result?.ok) setError(result?.message ?? t.errors.offline);
    });

  return (
    <span className="shrink-0 text-right">
      <Button variant="ghost" aria-label={label} onClick={onClick} disabled={pending}>
        {t.plan.logs.remove}
      </Button>
      {error && (
        <span role="alert" className="block text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
