import Form from "next/form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { TextLink } from "@/components/ui/text-link";
import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import type { TeamFilters } from "../filters";

type TeamFiltersFormProps = { teamId: string; filters: TeamFilters; today: string };

export function TeamFiltersForm({ teamId, filters, today }: TeamFiltersFormProps) {
  const text = t.teams.filters;
  const { from, to, areaId } = filters;
  return (
    <Form
      key={`${from}-${to}-${areaId}`}
      action={`/equipos/${teamId}`}
      className="flex flex-wrap items-end gap-3"
    >
      <Field name="desde" type="date" label={text.from} defaultValue={from} max={today} required />
      <Field name="hasta" type="date" label={text.to} defaultValue={to} max={today} required />
      <div className="flex min-w-48 grow sm:max-w-64">
        <SelectField
          name="area"
          label={text.area}
          defaultValue={areaId ?? ""}
          options={[
            { value: "", label: text.allAreas },
            ...AREAS.map((area) => ({ value: area.id, label: area.name })),
          ]}
        />
      </div>
      <Button type="submit" variant="secondary">
        {text.apply}
      </Button>
      {!filters.isDefault && (
        <TextLink href={`/equipos/${teamId}`} className="text-sm">
          {text.reset}
        </TextLink>
      )}
    </Form>
  );
}
