"use client";

import { useState } from "react";
import { forgetAccount } from "@/features/wheel/draft-store";
import { leaveTo } from "@/lib/leave-to";
import { authRequest } from "./client";

export function useSignOut(userId: string) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setPending(true);
    setError(null);
    const result = await authRequest("/sign-out");
    if (result.ok) {
      await forgetAccount(userId);
      leaveTo("/");
      return;
    }
    setError(result.message);
    setPending(false);
  }

  return { signOut, pending, error };
}
