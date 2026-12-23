"use client";

import { useState, type ReactNode } from "react";
import { Button } from "./button";

type RevealProps = {
  label: string;
  accessibleLabel?: string;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  children: (close: () => void) => ReactNode;
};

export function Reveal({ label, accessibleLabel, variant, className, children }: RevealProps) {
  const [state, setState] = useState<"initial" | "open" | "returned">("initial");

  if (state === "open") return children(() => setState("returned"));
  return (
    <Button
      variant={variant}
      className={className}
      aria-label={accessibleLabel}
      autoFocus={state === "returned"}
      onClick={() => setState("open")}
    >
      {label}
    </Button>
  );
}
