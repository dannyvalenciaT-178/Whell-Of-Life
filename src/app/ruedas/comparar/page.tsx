import type { Metadata } from "next";
import Form from "next/form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { PageShell } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { LayerSwatch } from "@/components/wheel/layer-swatch";
import { WHEEL_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { requireActiveAccount } from "@/features/auth/account";
import { compareWheels, overlay } from "@/features/history/changes";
import { ChangesTable } from "@/features/history/components/changes-table";
import { HistorySections } from "@/features/history/components/history-sections";
import { getWheels, listWheelDates } from "@/features/history/queries";
import type { DatedWheel } from "@/features/history/types";
import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import { formatMoment } from "@/i18n/dates";

export const metadata: Metadata = { title: t.history.compare.metaTitle };

type Props = PageProps<"/ruedas/comparar">;

const wheelId = z.uuid().optional().catch(undefined);
const query = z.object({ a: wheelId, b: wheelId });

export default function ComparePage({ searchParams }: Props) {
  return (
    <PageShell title={t.history.compare.title} wide>
      <Compare searchParams={searchParams} />
    </PageShell>
  );
}

async function Compare({ searchParams }: Pick<Props, "searchParams">) {
  const { a, b } = query.parse(await searchParams);
  const account = await requireActiveAccount();
  const dates = await listWheelDates(account.id);

  if (dates.length < 2) {
    return (
      <div className="flex flex-col gap-6">
        <HistorySections current="compare" />
        <Notice>{t.history.compare.needTwo}</Notice>
      </div>
    );
  }

  const chosen = { a: a ?? dates[1].id, b: b ?? dates[0].id };
  const wheels = (await getWheels(account.id, [chosen.a, chosen.b])).sort(
    (first, second) => first.takenAt.getTime() - second.takenAt.getTime(),
  );
  const options = dates.map((wheel) => ({
    value: wheel.id,
    label: formatMoment(wheel.takenAt),
  }));

  return (
    <div className="flex flex-col gap-6">
      <HistorySections current="compare" />
      <Card>
        <Form
          key={`${chosen.a}-${chosen.b}`}
          action="/ruedas/comparar"
          className="flex flex-col gap-4 sm:flex-row sm:items-end"
        >
          <SelectField
            name="a"
            label={t.history.compare.before}
            defaultValue={wheels[0]?.id ?? chosen.a}
            options={options}
          />
          <SelectField
            name="b"
            label={t.history.compare.after}
            defaultValue={wheels[1]?.id ?? chosen.b}
            options={options}
          />
          <Button type="submit">{t.history.compare.submit}</Button>
        </Form>
      </Card>
      {wheels.length === 2 ? (
        <Comparison before={wheels[0]} after={wheels[1]} />
      ) : (
        <Notice tone="error">
          {chosen.a === chosen.b ? t.history.compare.same : t.history.compare.missing}
        </Notice>
      )}
    </div>
  );
}

function Comparison({ before, after }: { before: DatedWheel; after: DatedWheel }) {
  const beforeDate = formatMoment(before.takenAt);
  const afterDate = formatMoment(after.takenAt);
  return (
    <Card className="grid items-center gap-8 lg:grid-cols-2">
      <figure>
        <svg
          viewBox={WHEEL_VIEWBOX}
          role="img"
          aria-label={t.history.compare.chart(beforeDate, afterDate)}
          className="mx-auto w-full max-w-110"
        >
          <WheelGraphic
            areas={AREAS}
            scores={overlay(before.scores, after.scores)}
            idPrefix="comparacion"
          />
        </svg>
        <figcaption className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
          <span className="flex items-center gap-2">
            <LayerSwatch layer="desired" />
            {beforeDate}
          </span>
          <span className="flex items-center gap-2">
            <LayerSwatch layer="current" />
            {afterDate}
          </span>
        </figcaption>
      </figure>
      <ChangesTable
        changes={compareWheels(AREAS, before.scores, after.scores)}
        beforeLabel={t.history.compare.before}
        afterLabel={t.history.compare.after}
      />
    </Card>
  );
}
