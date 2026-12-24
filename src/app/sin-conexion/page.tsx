import type { Metadata } from "next";
import { PageShell } from "@/components/ui/page";
import { LastWheel } from "@/features/offline/components/last-wheel";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.offline.metaTitle, robots: { index: false } };

export default function OfflinePage() {
  return (
    <PageShell title={t.offline.title} lead={t.offline.lead} wide>
      <LastWheel />
    </PageShell>
  );
}
