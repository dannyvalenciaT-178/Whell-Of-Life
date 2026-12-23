"use client";

import { t } from "@/i18n";
import { revokeInvitation } from "../actions";
import { ActionButton } from "./action-button";

export function RevokeInvitation({ id, target }: { id: string; target: string }) {
  return (
    <ActionButton
      label={t.admin.invitations.revoke}
      accessibleLabel={t.admin.invitations.revokeLabel(target)}
      action={() => revokeInvitation(id)}
    />
  );
}
