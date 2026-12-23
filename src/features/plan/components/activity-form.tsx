"use client";

import { Field } from "@/components/ui/field";
import { t } from "@/i18n";
import type { ActionResult } from "@/lib/action-result";
import { useForm } from "@/lib/use-form";
import { PLAN_LIMITS } from "../limits";
import { FormActions } from "@/components/ui/form-actions";

type ActivityFormProps = {
  title?: string;
  dueDate?: string | null;
  submit: (values: { title: string; dueDate: string }) => Promise<ActionResult>;
  onClose: () => void;
};

export function ActivityForm({ title, dueDate, submit, onClose }: ActivityFormProps) {
  const { pending, error, form } = useForm(async (value) => {
    const result = await submit({ title: value("title"), dueDate: value("dueDate") }).catch(
      () => null,
    );
    if (!result?.ok) return result?.message ?? t.errors.offline;
    onClose();
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-4">
      <Field
        name="title"
        label={t.plan.activities.name}
        defaultValue={title}
        required
        autoFocus
        autoComplete="off"
        maxLength={PLAN_LIMITS.title}
      />
      <Field
        name="dueDate"
        type="date"
        label={t.plan.activities.due}
        defaultValue={dueDate ?? ""}
        className="sm:max-w-60"
      />
      <FormActions error={error} pending={pending} onCancel={onClose} />
    </form>
  );
}
