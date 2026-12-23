"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { t } from "@/i18n";
import { useForm } from "@/lib/use-form";
import { saveVision } from "../actions";
import { PLAN_LIMITS } from "../limits";

type VisionFormProps = { areaId: string; vision: string; note: string };

export function VisionForm({ planId, ...props }: VisionFormProps & { planId: string | null }) {
  const [shownPlan, setShownPlan] = useState({ id: planId, version: 0 });
  if (shownPlan.id !== planId) {
    const wasReplaced = shownPlan.id !== null;
    setShownPlan({ id: planId, version: shownPlan.version + (wasReplaced ? 1 : 0) });
  }
  return <Form key={shownPlan.version} {...props} />;
}

function Form({ areaId, vision, note }: VisionFormProps) {
  const [saved, setSaved] = useState(false);
  const { pending, error, form } = useForm(async (value) => {
    setSaved(false);
    const result = await saveVision({
      areaId,
      vision: value("vision"),
      note: value("note"),
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    setSaved(true);
    return null;
  });

  return (
    <form {...form} onChange={() => setSaved(false)} className="flex flex-col gap-4">
      <TextArea
        name="vision"
        label={t.plan.vision.label}
        defaultValue={vision}
        maxLength={PLAN_LIMITS.vision}
      />
      <TextArea
        name="note"
        label={t.plan.vision.note}
        rows={2}
        defaultValue={note}
        maxLength={PLAN_LIMITS.note}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex items-center gap-4">
        <Button type="submit" variant="secondary" disabled={pending}>
          {t.plan.vision.save}
        </Button>
        <p role="status" className="text-sm text-muted">
          {saved && t.plan.vision.saved}
        </p>
      </div>
    </form>
  );
}
