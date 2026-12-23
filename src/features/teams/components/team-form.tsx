"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormActions } from "@/components/ui/form-actions";
import { Notice } from "@/components/ui/notice";
import { Reveal } from "@/components/ui/reveal";
import { TextArea } from "@/components/ui/text-area";
import { t } from "@/i18n";
import { useForm } from "@/lib/use-form";
import { createTeam, updateTeam } from "../actions";
import { TEAM_LIMITS } from "../limits";

type TeamFieldsProps = { name?: string; description?: string; autoFocus?: boolean };

function TeamFields({ name, description, autoFocus }: TeamFieldsProps) {
  return (
    <>
      <Field
        name="name"
        label={t.teams.name}
        defaultValue={name}
        maxLength={TEAM_LIMITS.name}
        autoComplete="off"
        autoFocus={autoFocus}
        required
      />
      <TextArea
        name="description"
        label={t.teams.description}
        defaultValue={description}
        maxLength={TEAM_LIMITS.description}
        rows={2}
      />
    </>
  );
}

export function NewTeam() {
  return (
    <Reveal label={t.teams.create} className="self-start">
      {(close) => <NewTeamForm onClose={close} />}
    </Reveal>
  );
}

function NewTeamForm({ onClose }: { onClose: () => void }) {
  const { pending, error, form } = useForm(async (value) => {
    const result = await createTeam({
      name: value("name"),
      description: value("description"),
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    onClose();
    return null;
  });
  return (
    <form {...form} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <TeamFields autoFocus />
      <FormActions
        error={error}
        pending={pending}
        submitLabel={t.teams.create}
        onCancel={onClose}
      />
    </form>
  );
}

type EditTeamProps = { id: string; name: string; description: string };

export function EditTeam({ id, name, description }: EditTeamProps) {
  const [saved, setSaved] = useState(false);
  const { pending, error, form } = useForm(async (value) => {
    setSaved(false);
    const result = await updateTeam({
      id,
      name: value("name"),
      description: value("description"),
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    setSaved(true);
    return null;
  });
  return (
    <form {...form} onChange={() => setSaved(false)} className="flex flex-col gap-4">
      <TeamFields name={name} description={description} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex items-center gap-4">
        <Button type="submit" variant="secondary" disabled={pending}>
          {t.teams.save}
        </Button>
        <p role="status" className="text-sm text-muted">
          {saved && t.teams.saved}
        </p>
      </div>
    </form>
  );
}
