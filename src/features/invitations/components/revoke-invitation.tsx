"use client";

import { t } from "@/i18n";
import { revokeInvitation } from "../actions";
import { ActionButton } from "@/components/ui/action-button";

export function RevokeInvitation({ id, created }: { id: string; created: string }) {
  return (
    <ActionButton
      label={t.invitations.revoke}
      accessibleLabel={t.invitations.revokeLabel(created)}
      action={() => revokeInvitation(id)}
    />
  );
}
