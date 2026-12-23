import type { Metadata } from "next";
import { Notice } from "@/components/ui/notice";
import { PageShell } from "@/components/ui/page";
import { requireActiveAccount } from "@/features/auth/account";
import { Evolution } from "@/features/history/components/evolution";
import { HistorySections } from "@/features/history/components/history-sections";
import { EVOLUTION_LIMIT, listWheels } from "@/features/history/queries";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.history.evolution.metaTitle };

export default function EvolutionPage() {
  return (
    <PageShell title={t.history.evolution.title} wide>
      <EvolutionContent />
    </PageShell>
  );
}

async function EvolutionContent() {
  const account = await requireActiveAccount();
  const wheels = (await listWheels(account.id, { limit: EVOLUTION_LIMIT })).reverse();

  return (
    <div className="flex flex-col gap-6">
      <HistorySections current="evolution" />
      {wheels.length < 2 ? (
        <Notice>{t.history.evolution.needTwo}</Notice>
      ) : (
        <Evolution key={wheels.map((wheel) => wheel.id).join()} wheels={wheels} />
      )}
      {wheels.length === EVOLUTION_LIMIT && (
        <p className="text-sm text-muted">{t.history.evolution.limited(EVOLUTION_LIMIT)}</p>
      )}
    </div>
  );
}
