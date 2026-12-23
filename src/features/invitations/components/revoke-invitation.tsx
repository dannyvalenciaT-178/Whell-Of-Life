"use client";

import { t } from "@/i18n";
import { revokeInvitation } from "../actions";
import { ActionButton } from "@/components/ui/action-button";

export function RevokeInvitation({ id, target }: { id: string; target: string }) {
  return (
    <ActionButton
      label={t.invitations.revoke}
      accessibleLabel={t.invitations.revokeLabel(target)}
      action={() => revokeInvitation(id)}
    />
  );
}
