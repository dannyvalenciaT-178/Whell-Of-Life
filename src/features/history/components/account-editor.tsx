"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { saveWheel, syncDraft } from "@/features/wheel/actions";
import {
  WheelWorkspace,
  type SaveActionProps,
} from "@/features/wheel/components/wheel-workspace";
import { createAccountStore } from "@/features/wheel/draft-store";
import type { WheelScores } from "@/features/wheel/types";
import { t } from "@/i18n";
import { createUuid } from "@/lib/uuid";

type AccountEditorProps = {
  userId: string;
  serverDraft: { scores: WheelScores; updatedAt: number } | null;
  lastSavedAt: number;
};

export function AccountEditor({ userId, serverDraft, lastSavedAt }: AccountEditorProps) {
  const [store] = useState(() =>
    createAccountStore({
      userId,
      serverDraft,
      lastSavedAt,
      sync: async (scores, updatedAt) => (await syncDraft({ scores, updatedAt })).ok,
    }),
  );
  return <WheelWorkspace store={store} SaveAction={SaveWheel} />;
}

function SaveWheel({ scores, scored, takeForSaving, onSaved }: SaveActionProps) {
  const router = useRouter();
  const wheelId = useRef<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSave() {
    setPending(true);
    setError(null);
    const id = (wheelId.current ??= createUuid());
    const { updatedAt, putBack } = takeForSaving();
    const result = await saveWheel({ id, scores, updatedAt }).catch(() => null);
    setPending(false);
    if (!result?.ok) {
      putBack();
      setError(result?.message ?? t.errors.offline);
      return;
    }
    wheelId.current = null;
    onSaved();
    router.push(`/ruedas/${id}`);
  }

  return (
    <>
      <Button onClick={onSave} disabled={scored === 0 || pending}>
        {pending ? t.actions.saving : t.actions.saveWheel}
      </Button>
      {error && (
        <Notice tone="error" className="sm:order-last">
          {error}
        </Notice>
      )}
    </>
  );
}
