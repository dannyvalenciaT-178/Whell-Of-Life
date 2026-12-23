"use client";

import { ActionButton } from "@/components/ui/action-button";
import { t } from "@/i18n";
import { deleteComment } from "../actions";

export function DeleteComment({ id, date }: { id: string; date: string }) {
  return (
    <ActionButton
      label={t.comments.remove}
      accessibleLabel={t.comments.removeLabel(date)}
      variant="ghost"
      action={() => deleteComment(id)}
    />
  );
}
