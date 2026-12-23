"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Reveal } from "@/components/ui/reveal";
import { Segmented } from "@/components/ui/segmented";
import type { ActivityStatus } from "@/db/schema";
import { t } from "@/i18n";
import { formatDay } from "@/i18n/dates";
import { addGoal, deleteActivity, setActivityStatus, updateActivity } from "../actions";
import type { Activity } from "../types";
import { ActivityForm } from "./activity-form";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { GoalForm } from "./goal-form";
import { GoalItem } from "./goal-item";

const STATUSES: readonly ActivityStatus[] = ["pending", "doing", "done"];

type ActivityCardProps = { activity: Activity; color: string; today: string };

export function ActivityCard({ activity, color, today }: ActivityCardProps) {
  const text = t.plan.activities;
  const [status, showStatus] = useOptimistic(activity.status);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const isDone = status === "done";
  const isOverdue = !isDone && activity.dueDate !== null && activity.dueDate < today;

  const onStatus = (next: ActivityStatus) =>
    startTransition(async () => {
      setError(null);
      showStatus(next);
      const result = await setActivityStatus({ id: activity.id, status: next }).catch(() => null);
      if (!result?.ok) setError(result?.message ?? t.errors.offline);
    });

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold wrap-anywhere">{activity.title}</h3>
        {activity.dueDate && (
          <p className={isOverdue ? "text-sm font-medium text-danger" : "text-sm text-muted"}>
            {(isOverdue ? text.overdue : text.dueOn)(formatDay(activity.dueDate))}
          </p>
        )}
      </div>
      <Segmented
        legend={text.status(activity.title)}
        hideLegend
        value={status}
        options={STATUSES.map((value) => ({ value, label: text.statuses[value] }))}
        onChange={onStatus}
        className="sm:max-w-96"
      />
      {error && <Notice tone="error">{error}</Notice>}
      {activity.goals.length > 0 && (
        <ul className="divide-y divide-line border-t border-line pt-4">
          {activity.goals.map((goal) => (
            <GoalItem key={goal.id} goal={goal} color={color} today={today} canLog={!isDone} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Reveal
          label={t.plan.goals.add}
          accessibleLabel={t.plan.goals.addLabel(activity.title)}
          variant="secondary"
        >
          {(close) => (
            <div className="w-full">
              <GoalForm
                submit={(values) => addGoal({ activityId: activity.id, ...values })}
                onClose={close}
              />
            </div>
          )}
        </Reveal>
        <Reveal label={text.edit} accessibleLabel={text.editLabel(activity.title)} variant="ghost">
          {(close) => (
            <div className="w-full">
              <ActivityForm
                title={activity.title}
                dueDate={activity.dueDate}
                submit={(values) => updateActivity({ id: activity.id, ...values })}
                onClose={close}
              />
            </div>
          )}
        </Reveal>
        <ConfirmButton
          label={text.remove}
          accessibleLabel={text.removeLabel(activity.title)}
          title={text.removeTitle}
          body={text.removeBody}
          confirmLabel={t.form.remove}
          action={() => deleteActivity(activity.id)}
        />
      </div>
    </Card>
  );
}
