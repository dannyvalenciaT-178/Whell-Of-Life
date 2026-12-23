"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";
import { Reveal } from "@/components/ui/reveal";
import { t } from "@/i18n";
import { today } from "@/i18n/dates";
import { useForm } from "@/lib/use-form";
import { createUuid } from "@/lib/uuid";
import { logProgress } from "../actions";
import { PLAN_LIMITS } from "../limits";
import type { Goal } from "../types";
import { FormActions } from "@/components/ui/form-actions";

export function LogProgress({ goal }: { goal: Goal }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <Reveal
        label={t.plan.logs.add}
        accessibleLabel={t.plan.logs.addLabel(goal.title)}
        variant="secondary"
        className="self-start"
      >
        {(close) => (
          <LogForm
            goal={goal}
            onStart={() => setDone(false)}
            onDone={() => {
              setDone(true);
              close();
            }}
            onCancel={close}
          />
        )}
      </Reveal>
      <p role="status" className="text-sm text-muted empty:hidden">
        {done && t.plan.logs.done}
      </p>
    </div>
  );
}

type LogFormProps = {
  goal: Goal;
  onStart: () => void;
  onDone: () => void;
  onCancel: () => void;
};

function LogForm({ goal, onStart, onDone, onCancel }: LogFormProps) {
  const text = t.plan.logs;
  const [id] = useState(createUuid);
  const [now] = useState(today);
  const { pending, error, form } = useForm(async (value) => {
    onStart();
    const result = await logProgress({
      id,
      goalId: goal.id,
      value: Number(value("value")),
      loggedOn: value("loggedOn"),
      note: value("note"),
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    onDone();
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-4 rounded-xl bg-canvas p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="value"
          type="number"
          inputMode="decimal"
          step="0.01"
          min={goal.mode === "sum" ? "0.01" : undefined}
          max={PLAN_LIMITS.amount}
          label={text[goal.mode](goal.unit)}
          required
          autoFocus
        />
        <Field
          name="loggedOn"
          type="date"
          label={text.date}
          defaultValue={now}
          min={goal.startDate}
          max={goal.endDate !== null && goal.endDate < now ? goal.endDate : now}
          required
        />
      </div>
      <Field
        name="note"
        label={text.note}
        autoComplete="off"
        maxLength={PLAN_LIMITS.entryNote}
      />
      <FormActions
        error={error}
        pending={pending}
        submitLabel={text.submit}
        onCancel={onCancel}
      />
    </form>
  );
}
