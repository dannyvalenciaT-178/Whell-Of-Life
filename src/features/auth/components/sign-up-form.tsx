"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { authRequest } from "../client";
import { findPersonError, PASSWORD_MAX, PASSWORD_MIN, readPerson } from "../person";
import { PRIVACY_VERSION } from "../privacy";
import { PersonFields } from "./person-fields";
import { PrivacyConsent } from "./privacy-consent";
import { useForm } from "@/lib/use-form";

export function SignUpForm({ callbackURL }: { callbackURL: string }) {
  const { pending, error, form } = useForm(async (value) => {
    const person = readPerson(value);
    const problem = findPersonError(person);
    if (problem) return t.errors[problem];
    const result = await authRequest("/sign-up/email", {
      ...person,
      email: value("email").trim(),
      password: value("password"),
      privacyVersion: PRIVACY_VERSION,
    });
    if (!result.ok) return result.message;
    leaveTo(callbackURL);
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-4">
      <PersonFields />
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
      <PrivacyConsent />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending}>
        {t.account.signUp.submit}
      </Button>
    </form>
  );
}
