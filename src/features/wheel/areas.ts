import { t } from "@/i18n";
import type { Area } from "./types";

const CATALOG = [
  { id: "crecimiento", color: "#be185d" },
  { id: "negocios-estudios", color: "#0369a1" },
  { id: "familia", color: "#b98500" },
  { id: "salud", color: "#047857" },
  { id: "amigos", color: "#a21caf" },
  { id: "recreacion", color: "#b45309" },
  { id: "amor", color: "#ec4899" },
  { id: "contribucion", color: "#3b82f6" },
  { id: "finanzas", color: "#5f9400" },
  { id: "espiritual", color: "#4f46e5" },
] as const;

export const AREAS: readonly Area[] = CATALOG.map((area) => ({ ...area, ...t.areas[area.id] }));
