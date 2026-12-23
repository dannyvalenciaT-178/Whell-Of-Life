"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import type { ActionResult } from "@/lib/action-result";

type ConfirmButtonProps = {
  label: string;
  accessibleLabel?: string;
  title: string;
  body: string;
  confirmLabel: string;
  variant?: "secondary" | "ghost";
  confirmVariant?: "primary" | "danger";
  action: () => Promise<ActionResult>;
};

export function ConfirmButton({
  label,
  accessibleLabel,
  title,
  body,
  confirmLabel,
  variant = "ghost",
  confirmVariant = "danger",
  action,
}: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onConfirm() {
    setPending(true);
    setError(null);
    const result = await action().catch(() => null);
    setPending(false);
    if (result?.ok) setOpen(false);
    else setError(result?.message ?? t.errors.offline);
  }

  function onClose() {
    setOpen(false);
    setError(null);
  }

  return (
    <>
      <Button variant={variant} aria-label={accessibleLabel} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={onClose}
        title={title}
        actions={
          <>
            <Button variant="secondary" onClick={onClose}>
              {t.plan.cancel}
            </Button>
            <Button variant={confirmVariant} onClick={onConfirm} disabled={pending}>
              {confirmLabel}
            </Button>
          </>
        }
      >
        <p>{body}</p>
        {error && (
          <Notice tone="error" className="mt-3">
            {error}
          </Notice>
        )}
      </Dialog>
    </>
  );
}
