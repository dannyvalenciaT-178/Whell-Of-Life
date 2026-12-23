import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Loading } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TextLink } from "@/components/ui/text-link";
import { AreaIcon } from "@/components/wheel/area-icon";
import { requireActiveAccount } from "@/features/auth/account";
import { listWheels } from "@/features/history/queries";
import { ActivityCard } from "@/features/plan/components/activity-card";
import { AddActivity } from "@/features/plan/components/add-activity";
import { ClosedPlans } from "@/features/plan/components/closed-plans";
import { ClosePlan } from "@/features/plan/components/plan-buttons";
import { VisionForm } from "@/features/plan/components/vision-form";
import { getAreaPlan, listClosedPlans } from "@/features/plan/queries";
import { CommentList } from "@/features/teams/components/comment-list";
import { Sharing } from "@/features/teams/components/sharing";
import { getAudience, listComments } from "@/features/teams/queries";
import { MAX_ACTIVITIES } from "@/features/plan/types";
import { AREAS } from "@/features/wheel/areas";
import { getScore, type Area, type WheelScores } from "@/features/wheel/types";
import { t } from "@/i18n";
import { today } from "@/i18n/dates";

type Props = PageProps<"/plan/[area]">;

const findArea = (id: string) => AREAS.find((area) => area.id === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const area = findArea((await params).area);
  return { title: area ? `${t.plan.metaTitle}: ${area.name}` : t.plan.metaTitle };
}

export default function AreaPlanPage({ params }: Props) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={<Loading />}>
        <AreaPlan params={params} />
      </Suspense>
    </div>
  );
}

async function AreaPlan({ params }: Pick<Props, "params">) {
  const area = findArea((await params).area);
  if (!area) notFound();
  const account = await requireActiveAccount();
  const [[wheel], plan, closed, audience] = await Promise.all([
    listWheels(account.id, { limit: 1 }),
    getAreaPlan(account.id, area.id),
    listClosedPlans(account.id, area.id),
    getAudience(account.id),
  ]);
  const comments = plan ? await listComments(account.id, { planId: plan.id }) : [];
  const activities = plan?.activities ?? [];
  const now = today();
  const text = t.plan.activities;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <TextLink href="/plan" className="text-sm">
          {t.plan.area.back}
        </TextLink>
        <div className="mt-2 flex items-center gap-3">
          <AreaIcon area={area} />
          <h1 className="text-3xl font-semibold tracking-tight">{area.name}</h1>
        </div>
        <p className="mt-2 text-muted">{area.question}</p>
        <Scores area={area} scores={wheel?.scores ?? {}} initial={plan?.initialScore ?? null} />
        {plan?.percent != null && (
          <div className="mt-4">
            <ProgressBar
              label={t.plan.progressOf(area.name)}
              percent={plan.percent}
              color={area.color}
            />
          </div>
        )}
      </header>

      {plan && (audience || plan.visibility === "team") && (
        <Card>
          <Sharing
            kind="plan"
            id={plan.id}
            shared={plan.visibility === "team"}
            audience={audience}
          />
        </Card>
      )}
      {comments.length > 0 && (
        <Card>
          <h2 className="mb-4 text-xl font-semibold">{t.comments.ofCoach}</h2>
          <CommentList comments={comments} />
        </Card>
      )}

      <Card>
        <h2 className="mb-4 text-xl font-semibold">{t.plan.vision.title}</h2>
        <VisionForm
          planId={plan?.id ?? null}
          areaId={area.id}
          vision={plan?.vision ?? ""}
          note={plan?.note ?? ""}
        />
      </Card>

      <section aria-labelledby="actividades" className="flex flex-col gap-4">
        <div>
          <h2 id="actividades" className="text-xl font-semibold">
            {text.title}
          </h2>
          <p className="text-sm text-muted">
            {(activities.length < MAX_ACTIVITIES ? text.lead : text.full)(MAX_ACTIVITIES)}
          </p>
        </div>
        {activities.map((activity) => (
          <ActivityCard key={activity.id} activity={activity} color={area.color} today={now} />
        ))}
        {activities.length < MAX_ACTIVITIES && <AddActivity areaId={area.id} />}
      </section>

      {plan && (
        <div>
          <ClosePlan id={plan.id} />
        </div>
      )}
      {closed.length > 0 && <ClosedPlans plans={closed} />}
    </div>
  );
}

type ScoresProps = { area: Area; scores: WheelScores; initial: number | null };

function Scores({ area, scores, initial }: ScoresProps) {
  const text = t.plan.area;
  const current = getScore(scores, area.id, "current");
  const goal = getScore(scores, area.id, "goal");
  const desired = getScore(scores, area.id, "desired");
  const parts = [
    current === null ? text.unscored : text.scoreNow(current),
    goal !== null && text.scoreGoal(goal),
    desired !== null && text.scoreDesired(desired),
    initial !== null && initial !== current && text.scoreBefore(initial),
  ].filter(Boolean);
  return <p className="mt-2 text-sm font-medium">{parts.join(" · ")}</p>;
}
