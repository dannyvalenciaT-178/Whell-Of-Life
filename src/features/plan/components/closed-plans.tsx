import { Card } from "@/components/ui/card";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import type { listClosedPlans } from "../queries";
import { DeletePlan } from "./plan-buttons";

type ClosedPlansProps = { plans: Awaited<ReturnType<typeof listClosedPlans>> };

export function ClosedPlans({ plans }: ClosedPlansProps) {
  const text = t.plan.closed;
  return (
    <section aria-labelledby="planes-anteriores">
      <h2 id="planes-anteriores" className="mb-4 text-xl font-semibold">
        {text.title}
      </h2>
      <ul className="flex flex-col gap-4">
        {plans.map((plan) => {
          const period = text.period(formatDate(plan.createdAt), formatDate(plan.archivedAt));
          return (
            <li key={plan.id}>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-x-4">
                  <p className="font-semibold">{period}</p>
                  <DeletePlan id={plan.id} period={period} />
                </div>
                {plan.vision && <p className="text-muted wrap-anywhere">{plan.vision}</p>}
                {plan.activities.length === 0 ? (
                  <p className="text-sm text-muted">{text.noActivities}</p>
                ) : (
                  <ul className="flex flex-col gap-1 text-sm">
                    {plan.activities.map((activity) => (
                      <li key={activity.id} className="flex justify-between gap-4">
                        <span className="min-w-0 wrap-anywhere">{activity.title}</span>
                        <span className="shrink-0 text-muted">
                          {t.plan.activities.statuses[activity.status]}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
