"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { authRequest } from "../client";
import { findNamesError, type PersonNames } from "../person";
import { NamesFields } from "./names-fields";
import { useForm } from "@/lib/use-form";

export function ProfileForm({ names }: { names: PersonNames }) {
  const [saved, setSaved] = useState(false);
  const { pending, error, form } = useForm(async (value) => {
    setSaved(false);
    const changes = {
      name: value("name"),
      paternalSurname: value("paternalSurname"),
      maternalSurname: value("maternalSurname"),
    };
    const namesError = findNamesError(changes);
    if (namesError) return namesError === "surname" ? t.errors.surname : t.errors.names;
    const result = await authRequest("/update-user", changes);
    if (!result.ok) return result.message;
    setSaved(true);
    return null;
  });

  return (
    <form {...form} className="flex flex-col items-start gap-4 *:w-full">
      <NamesFields defaults={names} />
      {error && <Notice tone="error">{error}</Notice>}
      {saved && <Notice tone="success">{t.account.page.profileSaved}</Notice>}
      <Button type="submit" variant="secondary" disabled={pending} className="sm:w-auto">
        {t.account.page.saveProfile}
      </Button>
    </form>
  );
}
