import { z } from "zod";
import { AREAS } from "@/features/wheel/areas";

const MAX_YEARS = 5;

const query = z.object({
  desde: z.iso.date().optional().catch(undefined),
  hasta: z.iso.date().optional().catch(undefined),
  area: z.enum(AREAS.map((area) => area.id)).optional().catch(undefined),
  tras: z.uuid().optional().catch(undefined),
});

export type TeamFilters = {
  from: string;
  to: string;
  areaId: string | null;
  after: string | null;
  isDefault: boolean;
};

function yearsBefore(day: string, years: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
}

export function parseFilters(
  params: Record<string, string | string[] | undefined>,
  today: string,
): TeamFilters {
  const { desde, hasta, area, tras } = query.parse(params);
  const to = hasta && hasta <= today ? hasta : today;
  const earliest = yearsBefore(to, MAX_YEARS);
  const standard = { from: yearsBefore(today, 1), to: today };
  const asked = desde && desde <= to ? desde : yearsBefore(to, 1);
  const from = asked < earliest ? earliest : asked;
  return {
    from,
    to,
    areaId: area ?? null,
    after: tras ?? null,
    isDefault: from === standard.from && to === standard.to && !area,
  };
}

export function teamHref(teamId: string, filters: TeamFilters, after: string | null): string {
  const params = new URLSearchParams();
  if (!filters.isDefault) {
    params.set("desde", filters.from);
    params.set("hasta", filters.to);
    if (filters.areaId) params.set("area", filters.areaId);
  }
  if (after) params.set("tras", after);
  const search = params.toString();
  return `/equipos/${teamId}${search && `?${search}`}`;
}
