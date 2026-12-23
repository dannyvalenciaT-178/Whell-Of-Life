import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/ui/page";
import { requireActiveAccount } from "@/features/auth/account";
import { AccountEditor } from "@/features/history/components/account-editor";
import { getDraft, getLastSavedChange } from "@/features/history/queries";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.history.newWheel };

export default function NewWheelPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{t.history.newTitle}</h1>
      <p className="mt-2 mb-6 max-w-2xl text-muted">{t.history.newLead}</p>
      <Suspense fallback={<Loading />}>
        <Editor />
      </Suspense>
    </div>
  );
}

async function Editor() {
  const account = await requireActiveAccount();
  const [draft, lastSavedAt] = await Promise.all([
    getDraft(account.id),
    getLastSavedChange(account.id),
  ]);
  return (
    <AccountEditor
      key={`${draft?.updatedAt}-${lastSavedAt}`}
      userId={account.id}
      serverDraft={draft}
      lastSavedAt={lastSavedAt}
    />
  );
}
