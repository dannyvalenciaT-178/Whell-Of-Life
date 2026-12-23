import { Field } from "@/components/ui/field";
import { t } from "@/i18n";
import { FIRST_NAMES_MAX, SURNAME_MAX, type PersonNames } from "../person";

export function NamesFields({ defaults }: { defaults?: PersonNames }) {
  return (
    <>
      <Field
        name="name"
        label={t.account.fields.firstNames}
        autoComplete="given-name"
        required
        maxLength={FIRST_NAMES_MAX}
        defaultValue={defaults?.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="paternalSurname"
          label={t.account.fields.paternalSurname}
          autoComplete="family-name"
          maxLength={SURNAME_MAX}
          defaultValue={defaults?.paternalSurname}
          hint={t.account.fields.surnameHint}
        />
        <Field
          name="maternalSurname"
          label={t.account.fields.maternalSurname}
          autoComplete="off"
          maxLength={SURNAME_MAX}
          defaultValue={defaults?.maternalSurname}
        />
      </div>
    </>
  );
}
