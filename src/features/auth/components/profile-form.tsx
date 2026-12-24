"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { authRequest } from "../client";
import { findPersonError, readPerson, type PersonData } from "../person";
import { PersonFields } from "./person-fields";
import { useForm } from "@/lib/use-form";

export function ProfileForm({ current }: { current: PersonData }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const { pending, error, form } = useForm(async (value) => {
    setSaved(false);
    const person = readPerson(value);
    const problem = findPersonError(person);
    if (problem) return t.errors[problem];
    const result = await authRequest("/update-user", person);
    if (!result.ok) return result.message;
    setSaved(true);
    router.refresh();
    return null;
  });

  return (
    <form {...form} className="flex flex-col items-start gap-4 *:w-full">
      <PersonFields defaults={current} />
      {error && <Notice tone="error">{error}</Notice>}
      {saved && <Notice tone="success">{t.account.page.profileSaved}</Notice>}
      <Button type="submit" variant="secondary" disabled={pending} className="sm:w-auto">
        {t.account.page.saveProfile}
      </Button>
    </form>
  );
}
