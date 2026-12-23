"use client";

import { t } from "@/i18n";
import { closePlan, deletePlan } from "../actions";
import { ConfirmButton } from "@/components/ui/confirm-button";

export function ClosePlan({ id }: { id: string }) {
  const text = t.plan.close;
  return (
    <ConfirmButton
      label={text.action}
      title={text.title}
      body={text.body}
      confirmLabel={text.confirm}
      variant="secondary"
      confirmVariant="primary"
      action={() => closePlan(id)}
    />
  );
}

export function DeletePlan({ id, period }: { id: string; period: string }) {
  const text = t.plan.closed;
  return (
    <ConfirmButton
      label={text.remove}
      accessibleLabel={text.removeLabel(period)}
      title={text.removeTitle}
      body={text.removeBody}
      confirmLabel={t.form.remove}
      action={() => deletePlan(id)}
    />
  );
}
