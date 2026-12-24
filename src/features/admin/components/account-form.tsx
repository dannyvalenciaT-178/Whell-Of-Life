"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { SelectField } from "@/components/ui/select-field";
import { ShareLink } from "@/components/ui/share-link";
import type { Role } from "@/db/schema";
import { PersonFields } from "@/features/auth/components/person-fields";
import { findPersonError, readPerson } from "@/features/auth/person";
import { t } from "@/i18n";
import { useForm } from "@/lib/use-form";
import { createAccount, type CreatedAccount } from "../actions";

const ROLE_OPTIONS = [
  { value: "member", label: t.admin.create.member },
  { value: "coach", label: t.admin.coach },
];

export function AccountForm() {
  const [created, setCreated] = useState<CreatedAccount | null>(null);
  if (created) return <Created account={created} onAnother={() => setCreated(null)} />;
  return <NewAccount onCreated={setCreated} />;
}

function NewAccount({ onCreated }: { onCreated: (account: CreatedAccount) => void }) {
  const { pending, error, form } = useForm(async (value) => {
    const person = readPerson(value);
    const problem = findPersonError(person);
    if (problem) return t.errors[problem];
    const result = await createAccount({
      ...person,
      email: value("email"),
      role: value("role") as Role,
    }).catch(() => null);
    if (!result?.ok) return result?.message ?? t.errors.offline;
    onCreated(result.data);
    return null;
  });

  return (
    <form {...form} className="flex flex-col gap-4">
      <PersonFields ownData={false} />
      <Field
        name="email"
        type="email"
        label={t.account.fields.email}
        autoComplete="off"
        required
        maxLength={254}
      />
      <SelectField name="role" label={t.admin.create.role} options={ROLE_OPTIONS} />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" disabled={pending} className="sm:self-start">
        {t.admin.create.submit}
      </Button>
    </form>
  );
}

function Created({ account, onAnother }: { account: CreatedAccount; onAnother: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="flex flex-col items-start gap-4">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
        {t.admin.create.doneTitle}
      </h2>
      <p className="text-muted wrap-anywhere">{t.admin.create.doneBody(account.person)}</p>
      {account.link ? (
        <div className="w-full">
          <p className="text-sm">{t.admin.passwordLink.body}</p>
          <ShareLink
            link={account.link}
            label={t.admin.passwordLink.label}
            shareText={t.admin.passwordLink.shareText}
          />
        </div>
      ) : (
        <Notice tone="error">{t.admin.create.linkFailed}</Notice>
      )}
      <Button variant="secondary" onClick={onAnother}>
        {t.admin.create.another}
      </Button>
    </div>
  );
}
