import { Suspense, type ReactNode } from "react";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { Card } from "./card";

export function Loading() {
  return <p className="text-muted">{t.account.loading}</p>;
}

type PageShellProps = { title: string; lead?: string; wide?: boolean; children: ReactNode };

export function PageShell({ title, lead, wide = false, children }: PageShellProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 py-8 sm:px-6 sm:py-12",
        wide ? "max-w-4xl" : "max-w-lg",
      )}
    >
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {lead && <p className="mt-2 text-muted">{lead}</p>}
      <div className="mt-6">
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </div>
    </div>
  );
}

export function FormCard({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <>
      <Card>{children}</Card>
      {footer && <div className="mt-6 text-sm text-muted">{footer}</div>}
    </>
  );
}
