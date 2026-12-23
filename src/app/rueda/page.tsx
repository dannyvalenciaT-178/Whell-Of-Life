import type { Metadata } from "next";
import { WheelWorkspace } from "@/features/wheel/components/wheel-workspace";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.wheel.metaTitle };

export default function WheelPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{t.wheel.title}</h1>
      <p className="mt-2 mb-6 max-w-2xl text-muted">{t.wheel.lead}</p>
      <WheelWorkspace />
    </div>
  );
}
