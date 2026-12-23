"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { useForm } from "@/lib/use-form";
import { t } from "@/i18n";
import { createInvitation } from "../actions";
import { INVITATION_LIMITS } from "../limits";

export function InvitationForm() {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { pending, error, form } = useForm(async (value) => {
    const result = await createInvitation({
      email: value("email").trim(),
      maxUses: Number(value("maxUses")),
      days: Number(value("days")),
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    setLink(result.data);
    setCopied(false);
    return null;
  });

  async function onCopy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <form {...form} className="flex flex-col gap-4">
      <Field
        name="email"
        type="email"
        label={t.admin.invitations.email}
        hint={t.admin.invitations.emailHint}
        autoComplete="off"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="maxUses"
          type="number"
          label={t.admin.invitations.maxUses}
          required
          min={1}
          max={INVITATION_LIMITS.uses}
          defaultValue={1}
        />
        <Field
          name="days"
          type="number"
          label={t.admin.invitations.days}
          required
          min={1}
          max={INVITATION_LIMITS.days}
          defaultValue={7}
        />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending} className="sm:self-start">
        {t.admin.invitations.create}
      </Button>
      {link && (
        <Notice tone="success" title={t.admin.invitations.readyTitle}>
          <p>{t.admin.invitations.readyBody}</p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field
              label={t.admin.invitations.link}
              value={link}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
              className="grow"
            />
            <Button variant="secondary" onClick={onCopy}>
              {copied ? t.admin.invitations.copied : t.admin.invitations.copy}
            </Button>
          </div>
        </Notice>
      )}
    </form>
  );
}
