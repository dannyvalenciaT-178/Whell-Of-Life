"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { t } from "@/i18n";
import { fullName, initials, type PersonNames } from "../person";
import { useSignOut } from "../use-sign-out";

type AccountMenuProps = PersonNames & { id: string; email: string };

const ITEM = "flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium hover:bg-sunken";

export function AccountMenu({ id, email, ...names }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { signOut, pending, error } = useSignOut(id);
  const person = fullName(names);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div
      ref={container}
      className="relative shrink-0"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center gap-2 rounded-full border border-control p-1 text-sm font-medium hover:bg-sunken md:pr-3"
      >
        <span className="sr-only">{t.nav.accountOf(person)}</span>
        <span
          aria-hidden="true"
          className="flex size-8.5 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white"
        >
          {initials(names)}
        </span>
        <span aria-hidden="true" className="max-w-32 truncate max-md:hidden">
          {names.name}
        </span>
        <svg
          viewBox="0 0 12 12"
          aria-hidden="true"
          className="size-3 fill-none stroke-current stroke-2 max-md:hidden"
        >
          <path d={open ? "M2 8l4-4 4 4" : "M2 4l4 4 4-4"} />
        </svg>
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute top-full right-0 z-20 mt-2 w-64 rounded-2xl border border-line bg-surface p-2 shadow-card"
        >
          <div className="border-b border-line px-3 pt-1 pb-3">
            <p className="font-semibold wrap-anywhere">{person}</p>
            <p className="text-sm text-muted wrap-anywhere">{email}</p>
          </div>
          <div className="pt-2">
            <Link href="/cuenta" onClick={() => setOpen(false)} className={ITEM}>
              {t.account.page.title}
            </Link>
            <button type="button" onClick={signOut} disabled={pending} className={ITEM}>
              {t.account.page.signOut}
            </button>
          </div>
          {error && (
            <p role="alert" className="px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
