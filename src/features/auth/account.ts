import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { withUser } from "@/db/client";
import { profiles, type Role, type Status } from "@/db/schema";
import { getAuth } from "./auth";

export type Account = {
  id: string;
  email: string;
  name: string;
  paternalSurname: string;
  maternalSurname: string;
  nationalId: string;
  role: Role;
  isAdmin: boolean;
  status: Status;
};

export const getAccount = cache(async (): Promise<Account | null> => {
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;

  const { user } = session;
  const [profile] = await withUser(user.id, (tx) =>
    tx
      .select({ role: profiles.role, isAdmin: profiles.isAdmin, status: profiles.status })
      .from(profiles)
      .where(eq(profiles.id, user.id)),
  );
  if (!profile) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    paternalSurname: user.paternalSurname ?? "",
    maternalSurname: user.maternalSurname ?? "",
    nationalId: user.nationalId ?? "",
    ...profile,
  };
});

export async function requireAccount(): Promise<Account> {
  return (await getAccount()) ?? redirect("/ingresar");
}

export function isBlocked(account: Account): boolean {
  return account.status === "rejected" || account.status === "suspended";
}

export async function requireUsableAccount(): Promise<Account> {
  const account = await requireAccount();
  return isBlocked(account) ? redirect("/ruedas") : account;
}

export async function requireActiveAccount(): Promise<Account> {
  const account = await requireAccount();
  return account.status === "active" ? account : redirect("/ruedas");
}

export async function requireAdmin(): Promise<Account> {
  const account = await requireAccount();
  if (!account.isAdmin || account.status !== "active") notFound();
  return account;
}
