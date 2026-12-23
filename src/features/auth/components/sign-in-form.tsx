"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { authRequest } from "../client";
import { CheckEmail } from "./check-email";
import { useForm } from "@/lib/use-form";

export function SignInForm({ callbackURL }: { callbackURL: string }) {
  const [unverified, setUnverified] = useState<string | null>(null);
  const { pending, error, form } = useForm(async (value) => {
    const email = value("email").trim();
    const result = await authRequest("/sign-in/email", {
      email,
      password: value("password"),
      callbackURL,
    });
    if (result.ok) {
      leaveTo(callbackURL);
      return null;
    }
    if (result.code === "EMAIL_NOT_VERIFIED") {
      setUnverified(email);
      return null;
    }
    return result.message;
  });

  if (unverified) {
    return (
      <CheckEmail
        email={unverified}
        resend={{ path: "/send-verification-email", body: { email: unverified, callbackURL } }}
      />
    );
  }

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
