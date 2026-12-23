"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import type { ActionResult } from "@/lib/action-result";

type ActionButtonProps = {
  label: string;
  accessibleLabel: string;
  variant?: "primary" | "secondary";
  action: () => Promise<ActionResult>;
};

export function ActionButton({
  label,
  accessibleLabel,
  variant = "secondary",
  action,
}: ActionButtonProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onClick = () =>
    startTransition(async () => {
      setError(null);
      const result = await action().catch(() => null);
      if (!result?.ok) setError(result?.message ?? t.errors.offline);
    });

  return (
    <div className="flex flex-col gap-1">
      <Button variant={variant} onClick={onClick} disabled={pending} aria-label={accessibleLabel}>
        {label}
      </Button>
      {error && (
        <p role="alert" className="max-w-48 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
