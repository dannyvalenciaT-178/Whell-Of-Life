"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { forgetAccount } from "@/features/wheel/draft-store";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { useForm } from "@/lib/use-form";
import { authRequest } from "../client";

const FORM_ID = "eliminar-cuenta";

export function DeleteAccount({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const { pending, error, form } = useForm(async (value) => {
    const result = await authRequest("/delete-user", { password: value("password") });
    if (!result.ok) return result.message;
    await forgetAccount(userId);
    leaveTo("/");
    return null;
  });

  const text = t.account.page.data;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {text.remove}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={text.removeTitle}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t.form.cancel}
            </Button>
            <Button type="submit" form={FORM_ID} variant="danger" disabled={pending}>
              {text.removeConfirm}
            </Button>
          </>
        }
      >
        <p>{text.removeBody}</p>
        {open && (
          <form id={FORM_ID} {...form} className="mt-4 flex flex-col gap-3 text-ink">
            <Field
              name="password"
              type="password"
              label={t.account.fields.password}
              autoComplete="current-password"
              required
            />
            {error && <Notice tone="error">{error}</Notice>}
          </form>
        )}
      </Dialog>
    </>
  );
}
