import type { ReactNode } from "react";
import type { Area } from "@/features/wheel/types";
import { cn } from "@/lib/cn";

const ICONS: Record<string, ReactNode> = {
  crecimiento: (
    <path d="M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6ZM12 15c0-3-2.5-5-6.5-5 0 3.5 2.5 5 6.5 5Z" />
  ),
  "negocios-estudios": (
    <path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v2" />
  ),
  familia: <path d="M4 11l8-7 8 7v9H4zM12 17l-2.2-2.2a1.5 1.5 0 0 1 2.2-2 1.5 1.5 0 0 1 2.2 2Z" />,
  salud: <path d="M3 12h4l2-6 4 12 2.5-6H21" />,
  amigos: (
    <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 19c0-3 2.5-5 6-5s6 2 6 5M16 11a2.5 2.5 0 1 0 0-5M17.5 14.5c2.2.5 3.5 2.2 3.5 4.5" />
  ),
  recreacion: (
    <path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
  ),
  amor: (
    <path d="M12 20l-7-7a4.5 4.5 0 0 1 7-5.5A4.5 4.5 0 0 1 19 13Z" />
  ),
  contribucion: (
    <path d="M3 14h3l4-1.5 4 1.5c1.2.5 1 2-.3 2H10M14 15.5l5-2c1.5-.5 2.5 1 1.3 2L14 20l-8-1.5H3M12 9l-1.8-1.8a1.3 1.3 0 0 1 1.8-1.8 1.3 1.3 0 0 1 1.8 1.8Z" />
  ),
  finanzas: (
    <path d="M12 10c3.9 0 7-1.3 7-3s-3.1-3-7-3-7 1.3-7 3 3.1 3 7 3ZM5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />
  ),
  espiritual: <path d="M12 3c.8 5.5 3.5 8.2 9 9-5.5.8-8.2 3.5-9 9-.8-5.5-3.5-8.2-9-9 5.5-.8 8.2-3.5 9-9Z" />,
};

export function AreaIcon({ area, className }: { area: Area; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-9 shrink-0 place-items-center rounded-full", className)}
      style={{ backgroundColor: `color-mix(in srgb, ${area.color} 14%, white)`, color: area.color }}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICONS[area.id] ?? <circle cx={12} cy={12} r={6} />}
      </svg>
    </span>
  );
}
