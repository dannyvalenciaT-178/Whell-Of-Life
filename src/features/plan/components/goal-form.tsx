"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SelectField } from "@/components/ui/select-field";
import type { Cadence, TrackingMode } from "@/db/schema";
import { t } from "@/i18n";
import { today } from "@/i18n/dates";
import type { ActionResult } from "@/lib/action-result";
import { useForm } from "@/lib/use-form";
import { PLAN_LIMITS } from "../limits";
import type { Goal } from "../types";
import { FormActions } from "@/components/ui/form-actions";

export type GoalInput = {
  title: string;
  unit: string;
  startValue: number | null;
  targetValue: number;
  cadence: Cadence;
  startDate: string;
  endDate: string;
};

type GoalFormProps = {
  goal?: Goal;
  submit: (values: GoalInput) => Promise<ActionResult>;
  onClose: () => void;
};

const MODES: readonly TrackingMode[] = ["sum", "latest"];
const CADENCES: readonly Cadence[] = ["monthly", "weekly", "daily", "once"];

const amountProps = {
  type: "number",
  inputMode: "decimal",
  step: "0.01",
  required: true,
  max: PLAN_LIMITS.amount,
} as const;

export function GoalForm({ goal, submit, onClose }: GoalFormProps) {
  const text = t.plan.goals;
  const [mode, setMode] = useState<TrackingMode>(goal?.mode ?? "sum");
  const [startDate] = useState(() => goal?.startDate ?? today());
  const { pending, error, form } = useForm(async (value) => {
    const result = await submit({
      title: value("title"),
      unit: value("unit"),
      startValue: mode === "latest" ? Number(value("startValue")) : null,
      targetValue: Number(value("targetValue")),
      cadence: mode === "latest" ? "once" : (value("cadence") as Cadence),
      startDate: goal?.startDate ?? value("startDate"),
      endDate: value("endDate"),
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    onClose();
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-4 rounded-xl bg-canvas p-4">
      <Field
        name="title"
        label={text.name}
        hint={text.nameHint}
        defaultValue={goal?.title}
        required
        autoFocus
        autoComplete="off"
        maxLength={PLAN_LIMITS.title}
      />
      {!goal && (
        <Segmented
          legend={text.mode}
          value={mode}
          options={MODES.map((value) => ({ value, label: text.modes[value] }))}
          onChange={setMode}
        />
      )}
      <p className="text-sm text-muted">{text.modeHints[mode]}</p>
      <div className="grid gap-4 sm:grid-cols-3">
        {mode === "latest" && (
          <Field
            {...amountProps}
            name="startValue"
            label={text.from}
            defaultValue={goal?.startValue ?? undefined}
          />
        )}
        <Field
          {...amountProps}
          name="targetValue"
          label={text.target}
          min={mode === "sum" ? "0.01" : undefined}
          defaultValue={goal?.targetValue}
        />
        <Field
          name="unit"
          label={text.unit}
          placeholder={text.unitHint}
          defaultValue={goal?.unit}
          required
          autoComplete="off"
          maxLength={PLAN_LIMITS.unit}
        />
        {mode === "sum" && (
          <SelectField
            name="cadence"
            label={text.cadence}
            defaultValue={goal?.cadence ?? "monthly"}
            options={CADENCES.map((value) => ({ value, label: text.cadences[value] }))}
          />
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {!goal && (
          <Field
            name="startDate"
            type="date"
            label={text.startDate}
            defaultValue={startDate}
            required
          />
        )}
        <Field
          name="endDate"
          type="date"
          label={text.endDate}
          defaultValue={goal?.endDate ?? ""}
        />
      </div>
      <FormActions error={error} pending={pending} onCancel={onClose} />
    </form>
  );
}
