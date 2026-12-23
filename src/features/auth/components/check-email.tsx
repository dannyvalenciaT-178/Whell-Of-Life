"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";
import { authRequest } from "../client";

type CheckEmailProps = {
  email: string;
  resend: { path: string; body: Record<string, unknown> };
};

export function CheckEmail({ email, resend }: CheckEmailProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [state, setState] = useState<"idle" | "working" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => headingRef.current?.focus(), []);

  async function onResend() {
    setState("working");
    setError(null);
    const result = await authRequest(resend.path, resend.body);
    setState(result.ok ? "sent" : "idle");
    if (!result.ok) setError(result.message);
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
        {t.account.checkEmail.title}
      </h2>
      <p className="text-muted wrap-anywhere">{t.account.checkEmail.body(email)}</p>
      {state === "sent" && <Notice tone="success">{t.account.checkEmail.resent}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <Button variant="secondary" onClick={onResend} disabled={state === "working"}>
        {t.account.checkEmail.resend}
      </Button>
    </div>
  );
}
