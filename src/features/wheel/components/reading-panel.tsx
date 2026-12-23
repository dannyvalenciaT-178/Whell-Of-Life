import type { ReactNode, Ref } from "react";
import { t } from "@/i18n";
import type { Reading } from "../reading";
import type { Area } from "../types";

type ReadingPanelProps = {
  reading: Reading | null;
  total: number;
  headingRef?: Ref<HTMLHeadingElement>;
  title?: string;
};

export function ReadingPanel({
  reading,
  total,
  headingRef,
  title = t.reading.title,
}: ReadingPanelProps) {
  return (
    <section aria-labelledby="lectura" className="@container">
      <h2
        id="lectura"
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-4 text-xl font-semibold outline-none"
      >
        {title}
      </h2>
      {reading ? <Findings reading={reading} total={total} /> : (
        <p className="mt-2 text-muted">{t.reading.empty}</p>
      )}
    </section>
  );
}

function Findings({ reading, total }: { reading: Reading; total: number }) {
  const { highest, lowest, spread, balance, gap, hasTargets, scored } = reading;
  return (
    <>
      {scored < total && (
        <p className="mt-1 text-sm text-muted">{t.reading.partial(scored, total)}</p>
      )}
      <dl className="mt-4 grid gap-3 @md:grid-cols-2 @4xl:grid-cols-4">
        {spread > 0 && (
          <>
            <Finding label={t.reading.highest} areas={highest.areas}>
              {t.reading.level(highest.score)}
            </Finding>
            <Finding label={t.reading.lowest} areas={lowest.areas}>
              {t.reading.level(lowest.score)}
            </Finding>
          </>
        )}
        {gap ? (
          <Finding label={t.reading.gap} areas={gap.areas}>
            {gap.target === "goal"
              ? t.reading.gapToGoal(gap.size)
              : t.reading.gapToDesired(gap.size)}
          </Finding>
        ) : (
          <Finding label={t.reading.gap} value={t.reading.noGap}>
            {hasTargets ? t.reading.gapReached : t.reading.noGapHint}
          </Finding>
        )}
        <Finding label={t.reading.balance} value={t.reading[balance]}>
          {t.reading.spread(spread, lowest.score, highest.score)}
        </Finding>
      </dl>
      <p className="mt-4 text-sm text-muted">{t.reading.balanceNote}</p>
    </>
  );
}

type FindingProps = { label: string; children: ReactNode } & (
  | { areas: readonly Area[]; value?: never }
  | { value: string; areas?: never }
);

function Finding({ label, areas, value, children }: FindingProps) {
  return (
    <div className="rounded-xl border border-line p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1">
        {areas && (
          <span aria-hidden="true" className="mb-1.5 flex gap-1">
            {areas.map((area) => (
              <span
                key={area.id}
                className="h-1.5 w-5 rounded-full"
                style={{ backgroundColor: area.color }}
              />
            ))}
          </span>
        )}
        <span className="block font-semibold">
          {areas ? t.reading.names(areas.map((area) => area.name)) : value}
        </span>
        <span className="block text-sm text-muted">{children}</span>
      </dd>
    </div>
  );
}
