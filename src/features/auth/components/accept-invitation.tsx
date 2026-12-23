"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { redeemInvitation } from "../actions";

export function AcceptInvitation({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onAccept() {
    setPending(true);
    setError(null);
    const result = await redeemInvitation(token).catch(() => null);
    if (result?.ok) {
      leaveTo("/ruedas");
      return;
    }
    setError(result?.message ?? t.errors.offline);
    setPending(false);
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {error && <Notice tone="error">{error}</Notice>}
      <Button onClick={onAccept} disabled={pending}>
        {t.account.invitation.accept}
      </Button>
    </div>
  );
}
