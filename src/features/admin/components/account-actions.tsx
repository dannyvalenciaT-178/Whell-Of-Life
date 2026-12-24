"use client";

import type { Role, Status } from "@/db/schema";
import { t } from "@/i18n";
import { setAccountRole, setAccountStatus } from "../actions";
import { ActionButton } from "@/components/ui/action-button";
import { PasswordLink } from "./password-link";

type AccountActionsProps = { userId: string; person: string; status: Status; role: Role };

export function AccountActions({ userId, person, status, role }: AccountActionsProps) {
  const change = (label: string, next: "active" | "rejected" | "suspended", primary = false) => (
    <ActionButton
      key={next}
      label={label}
      accessibleLabel={t.admin.actionFor(label, person)}
      variant={primary ? "primary" : "secondary"}
      action={() => setAccountStatus({ userId, status: next })}
    />
  );

  if (status === "pending") {
    return (
      <>
        {change(t.admin.approve, "active", true)}
        {change(t.admin.reject, "rejected")}
        <PasswordLink userId={userId} person={person} />
      </>
    );
  }
  if (status !== "active") return change(t.admin.reactivate, "active");

  const roleLabel = role === "coach" ? t.admin.removeCoach : t.admin.makeCoach;
  return (
    <>
      <PasswordLink userId={userId} person={person} />
      <ActionButton
        label={roleLabel}
        accessibleLabel={t.admin.actionFor(roleLabel, person)}
        action={() => setAccountRole({ userId, role: role === "coach" ? "member" : "coach" })}
      />
      {change(t.admin.suspend, "suspended")}
    </>
  );
}
