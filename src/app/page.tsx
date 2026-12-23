import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { WHEEL_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { AREAS } from "@/features/wheel/areas";
import type { WheelScores } from "@/features/wheel/types";
import { t } from "@/i18n";

const EXAMPLE_VALUES = [7, 8, 6, 5, 7, 4, 8, 3, 6, 7];
const EXAMPLE: WheelScores = Object.fromEntries(
  AREAS.map((area, index) => [
    area.id,
    { current: EXAMPLE_VALUES[index], desired: null, goal: null },
  ]),
);

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-10 sm:px-6 sm:py-16">
      <section className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {t.home.title}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">{t.home.lead}</p>
          <Link href="/rueda" className={buttonClass("primary", "mt-8 min-h-12 px-7 text-base")}>
            {t.home.cta}
          </Link>
          <p className="mt-3 text-sm text-muted">{t.home.ctaNote}</p>
        </div>
        <figure className="mx-auto w-full max-w-120">
          <svg viewBox={WHEEL_VIEWBOX} role="img" aria-label={t.home.exampleLabel}>
            <WheelGraphic areas={AREAS} scores={EXAMPLE} idPrefix="ejemplo" />
          </svg>
          <figcaption className="text-center text-sm text-muted">{t.home.exampleCaption}</figcaption>
        </figure>
      </section>

      <section aria-labelledby="pasos">
        <h2 id="pasos" className="text-2xl font-semibold">
          {t.home.stepsTitle}
        </h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {t.home.steps.map((step, index) => (
            <li key={step.title} className="border-t-2 border-ink pt-4">
              <h3 className="font-semibold">
                {index + 1}. {step.title}
              </h3>
              <p className="mt-1 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
