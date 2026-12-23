import { TextLink } from "@/components/ui/text-link";
import { t } from "@/i18n";
import type { NextStep } from "../next-step";

function describe(step: NextStep): string {
  const text = t.history.nextStep;
  switch (step.kind) {
    case "again":
      return text.again(step.days);
    case "gap":
      return text.gap(step.area.name, step.size);
    case "lowest":
      return text.lowest(step.area.name);
    case "steady":
      return text.steady;
    case "complete":
      return text.complete;
  }
}

export function NextStepCard({ step, canPlan }: { step: NextStep; canPlan: boolean }) {
  return (
    <div className="rounded-xl bg-info-soft px-4 py-3">
      <h3 className="text-sm font-semibold">{t.history.nextStep.title}</h3>
      <p className="mt-0.5">{describe(step)}</p>
      {canPlan && "area" in step && (
        <TextLink href={`/plan/${step.area.id}`} className="text-sm">
          {t.history.nextStep.plan(step.area.name)}
        </TextLink>
      )}
    </div>
  );
}
