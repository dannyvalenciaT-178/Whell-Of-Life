"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { accountDraftKey, openOfflineDb } from "@/features/wheel/draft-store";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { authRequest } from "../client";

export function SignOutButton({ userId }: { userId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSignOut() {
    setPending(true);
    const result = await authRequest("/sign-out");
    if (result.ok) {
      await openOfflineDb()
        .then((store) => store.deleteDraft(accountDraftKey(userId)))
        .catch(() => undefined);
      leaveTo("/");
      return;
    }
    setError(result.message);
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="ghost" onClick={onSignOut} disabled={pending}>
        {t.account.page.signOut}
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
