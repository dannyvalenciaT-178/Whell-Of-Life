import { Field } from "@/components/ui/field";
import { t } from "@/i18n";
import { FIRST_NAMES_MAX, SURNAME_MAX, type PersonData } from "../person";

type PersonFieldsProps = { defaults?: PersonData; ownData?: boolean };

export function PersonFields({ defaults, ownData = true }: PersonFieldsProps) {
  return (
    <>
      <Field
        name="name"
        label={t.account.fields.firstNames}
        autoComplete={ownData ? "given-name" : "off"}
        required
        maxLength={FIRST_NAMES_MAX}
        defaultValue={defaults?.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="paternalSurname"
          label={t.account.fields.paternalSurname}
          autoComplete={ownData ? "family-name" : "off"}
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
      <Field
        name="nationalId"
        label={t.account.fields.nationalId}
        hint={t.account.fields.nationalIdHint}
        autoComplete="off"
        required
        maxLength={24}
        defaultValue={defaults?.nationalId}
      />
    </>
  );
}
