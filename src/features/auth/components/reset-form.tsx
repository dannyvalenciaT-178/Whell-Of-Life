"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { authRequest } from "../client";
import { PASSWORD_MAX, PASSWORD_MIN } from "../person";
import { useForm } from "@/lib/use-form";

export function ResetForm({ token }: { token: string }) {
  const { pending, error, form } = useForm(async (value) => {
    const result = await authRequest("/reset-password", {
      newPassword: value("password"),
      token,
    });
    if (!result.ok) return result.message;
    leaveTo("/ingresar?aviso=contrasena");
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-4">
      <Field
        name="password"
        type="password"
        label={t.account.fields.newPassword}
        hint={t.account.fields.passwordHint(PASSWORD_MIN)}
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending}>
        {t.account.reset.submit}
      </Button>
    </form>
  );
}
