import type { ReactNode } from "react";
import { Suspense } from "react";
import { Loading } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";

export function TeamPage({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 py-8 sm:px-6 sm:py-12",
        wide ? "max-w-6xl" : "max-w-4xl",
      )}
    >
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </div>
  );
}

type TeamHeaderProps = {
  back: { href: string; label: string };
  title: string;
  lead?: string | null;
};

export function TeamHeader({ back, title, lead }: TeamHeaderProps) {
  return (
    <header>
      <TextLink href={back.href} className="text-sm">
        {back.label}
      </TextLink>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
      {lead && <p className="mt-2 text-muted wrap-anywhere">{lead}</p>}
    </header>
  );
}
