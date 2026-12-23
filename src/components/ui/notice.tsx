import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "info" | "success" | "error";

const TONES: Record<Tone, string> = {
  info: "bg-info-soft",
  success: "bg-success-soft",
  error: "bg-danger-soft",
};

type NoticeProps = { tone?: Tone; title?: string; children: ReactNode; className?: string };

export function Notice({ tone = "info", title, children, className }: NoticeProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-xl px-4 py-3 text-sm", TONES[tone], className)}
    >
      {title && <p className="font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}
