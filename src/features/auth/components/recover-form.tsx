"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { authRequest } from "../client";
import { CheckEmail } from "./check-email";
import { useForm } from "@/lib/use-form";

const PATH = "/request-password-reset";
const REDIRECT_TO = "/restablecer";

export function RecoverForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { pending, error, form } = useForm(async (value) => {
    const email = value("email").trim();
    const result = await authRequest(PATH, { email, redirectTo: REDIRECT_TO });
    if (!result.ok) return result.message;
    setSentTo(email);
    return null;
  });

  if (sentTo) {
    return (
      <CheckEmail
        email={sentTo}
        resend={{ path: PATH, body: { email: sentTo, redirectTo: REDIRECT_TO } }}
      />
    );
  }

  return (
    <form {...form} className="flex flex-col gap-4">
      <Field
        name="email"
        type="email"
        label={t.account.fields.email}
        autoComplete="email"
        required
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending}>
        {t.account.recover.submit}
      </Button>
    </form>
  );
}
