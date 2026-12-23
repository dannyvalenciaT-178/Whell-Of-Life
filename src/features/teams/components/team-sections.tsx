import { Tabs } from "@/components/ui/tabs";
import { t } from "@/i18n";

type TeamSectionsProps = { id: string; current: "panel" | "settings" };

export function TeamSections({ id, current }: TeamSectionsProps) {
  return (
    <Tabs
      label={t.teams.sections}
      tabs={[
        { href: `/equipos/${id}`, label: t.teams.panel, active: current === "panel" },
        {
          href: `/equipos/${id}/ajustes`,
          label: t.teams.settings,
          active: current === "settings",
        },
      ]}
    />
  );
}
