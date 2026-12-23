"use client";

import { useState, useSyncExternalStore, type SubmitEvent } from "react";

const subscribe = () => () => {};

export function useForm(submit: (values: (name: string) => string) => Promise<string | null>) {
  const interactive = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const message = await submit((name) => String(data.get(name) ?? ""));
    setError(message);
    setPending(false);
  }

  return { pending: pending || !interactive, error, form: { method: "post" as const, onSubmit } };
}
