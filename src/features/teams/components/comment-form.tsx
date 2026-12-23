"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { SelectField } from "@/components/ui/select-field";
import { TextArea } from "@/components/ui/text-area";
import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import { useForm } from "@/lib/use-form";
import { createUuid } from "@/lib/uuid";
import { addComment } from "../actions";
import { TEAM_LIMITS } from "../limits";

type CommentFormProps = { target: { wheelId: string } | { planId: string }; label?: string };

export function CommentForm(props: CommentFormProps) {
  const [sent, setSent] = useState(0);
  return (
    <div className="flex flex-col gap-2">
      <Form key={sent} {...props} onSent={() => setSent((count) => count + 1)} />
      <p role="status" className="text-sm text-muted empty:hidden">
        {sent > 0 && t.comments.sent}
      </p>
    </div>
  );
}

function Form({ target, label, onSent }: CommentFormProps & { onSent: () => void }) {
  const [id] = useState(createUuid);
  const { pending, error, form } = useForm(async (value) => {
    const result = await addComment({
      id,
      target: "wheelId" in target ? { ...target, areaId: value("areaId") } : target,
      body: value("body"),
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    onSent();
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-3">
      {"wheelId" in target && (
        <SelectField
          name="areaId"
          label={t.comments.area}
          options={AREAS.map((area) => ({ value: area.id, label: area.name }))}
        />
      )}
      <TextArea
        name="body"
        label={label ?? t.comments.body}
        maxLength={TEAM_LIMITS.comment}
        rows={2}
        required
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="secondary" disabled={pending} className="self-start">
        {t.comments.send}
      </Button>
    </form>
  );
}
