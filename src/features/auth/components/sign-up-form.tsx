"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { authRequest } from "../client";
import { findNamesError, PASSWORD_MAX, PASSWORD_MIN } from "../person";
import { CheckEmail } from "./check-email";
import { NamesFields } from "./names-fields";
import { useForm } from "@/lib/use-form";

export function SignUpForm({ callbackURL }: { callbackURL: string }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { pending, error, form } = useForm(async (value) => {
    const names = {
      name: value("name"),
      paternalSurname: value("paternalSurname"),
      maternalSurname: value("maternalSurname"),
    };
    const namesError = findNamesError(names);
    if (namesError) return namesError === "surname" ? t.errors.surname : t.errors.names;
    const email = value("email").trim();
    const result = await authRequest("/sign-up/email", {
      ...names,
      email,
      password: value("password"),
      callbackURL,
    });
    if (!result.ok) return result.message;
    setSentTo(email);
    return null;
  });

  if (sentTo) {
    return (
      <CheckEmail
        email={sentTo}
        resend={{ path: "/send-verification-email", body: { email: sentTo, callbackURL } }}
      />
    );
  }

  return (
    <form {...form} className="flex flex-col gap-4">
      <NamesFields />
      <Field
        name="email"
        type="email"
        label={t.account.fields.email}
        autoComplete="email"
        required
        maxLength={254}
      />
      <Field
        name="password"
        type="password"
        label={t.account.fields.password}
        hint={t.account.fields.passwordHint(PASSWORD_MIN)}
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending}>
        {t.account.signUp.submit}
      </Button>
    </form>
  );
}
