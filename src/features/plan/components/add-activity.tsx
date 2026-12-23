"use client";

import { Reveal } from "@/components/ui/reveal";
import { t } from "@/i18n";
import { addActivity } from "../actions";
import { ActivityForm } from "./activity-form";

export function AddActivity({ areaId }: { areaId: string }) {
  return (
    <Reveal label={t.plan.activities.add} className="self-start">
      {(close) => (
        <ActivityForm submit={(values) => addActivity({ areaId, ...values })} onClose={close} />
      )}
    </Reveal>
  );
}
