"use client";

import { ActionButton } from "@/components/ui/action-button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { Visibility } from "@/db/schema";
import { t } from "@/i18n";
import { setPlanVisibility, setWheelVisibility } from "../actions";

const KINDS = {
  wheel: {
    set: setWheelVisibility,
    title: t.sharing.wheelTitle,
    body: t.sharing.wheelBody,
    privateText: t.sharing.private,
    sharedText: t.sharing.shared,
  },
  plan: {
    set: setPlanVisibility,
    title: t.sharing.planTitle,
    body: t.sharing.planBody,
    privateText: t.sharing.privatePlan,
    sharedText: t.sharing.sharedPlan,
  },
};

type SharingProps = {
  kind: keyof typeof KINDS;
  id: string;
  shared: boolean;
  audience: readonly string[] | null;
};

export function Sharing({ kind, id, shared, audience }: SharingProps) {
  if (!audience && !shared) return null;
  const { set, title, body, privateText, sharedText } = KINDS[kind];
  const coaches = audience ?? [];
  const change = (visibility: Visibility) => () => set({ id, visibility });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="text-sm font-medium">
        {shared ? sharedText(coaches) : privateText}
      </p>
      {shared ? (
        <ActionButton
          label={t.sharing.stop}
          accessibleLabel={t.sharing.stop}
          action={change("private")}
        />
      ) : (
        <ConfirmButton
          label={t.sharing.action}
          title={title}
          body={[t.sharing.who(coaches), body, t.sharing.undo].join(" ")}
          confirmLabel={t.sharing.confirm}
          variant="secondary"
          confirmVariant="primary"
          action={change("team")}
        />
      )}
    </div>
  );
}
