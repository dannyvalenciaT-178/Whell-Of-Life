"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { authRequest } from "../client";
import { useForm } from "@/lib/use-form";

export function SignInForm({ callbackURL }: { callbackURL: string }) {
  const { pending, error, form } = useForm(async (value) => {
    const result = await authRequest("/sign-in/email", {
      email: value("email").trim(),
      password: value("password"),
    });
    if (!result.ok) return result.message;
    leaveTo(callbackURL);
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-4">
      <Field
        name="email"
        type="email"
        label={t.account.fields.email}
        autoComplete="username"
        required
      />
      <Field
        name="password"
        type="password"
        label={t.account.fields.password}
        autoComplete="current-password"
        required
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending}>
        {t.account.signIn.submit}
      </Button>
    </form>
  );
}
