import { Tabs } from "@/components/ui/tabs";
import { t } from "@/i18n";

type Section = "history" | "compare" | "evolution";

const SECTIONS: ReadonlyArray<{ id: Section; href: string }> = [
  { id: "history", href: "/ruedas" },
  { id: "compare", href: "/ruedas/comparar" },
  { id: "evolution", href: "/ruedas/evolucion" },
];

export function HistorySections({ current }: { current: Section }) {
  return (
    <Tabs
      label={t.history.nav}
      tabs={SECTIONS.map(({ id, href }) => ({
        href,
        label: t.history.tabs[id],
        active: id === current,
      }))}
    />
  );
}
