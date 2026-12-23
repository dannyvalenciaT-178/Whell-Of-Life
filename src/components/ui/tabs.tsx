import Link from "next/link";
import { cn } from "@/lib/cn";

type Tab = { href: string; label: string; active: boolean };

export function Tabs({ label, tabs }: { label: string; tabs: readonly Tab[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium",
            tab.active ? "border-ink bg-ink text-white" : "border-control bg-surface hover:bg-sunken",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
