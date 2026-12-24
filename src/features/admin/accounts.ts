import "server-only";
import { sql } from "drizzle-orm";
import { withUser } from "@/db/client";
import type { Role, Status } from "@/db/schema";

export const PAGE_SIZE = 25;

export type ListedAccount = {
  id: string;
  name: string;
  paternalSurname: string | null;
  maternalSurname: string | null;
  nationalId: string | null;
  email: string;
  role: Role;
  isAdmin: boolean;
  invited: boolean;
  createdAt: Date;
};

export type Cursor = { createdAt: Date; id: string };

export async function listAccounts(adminId: string, status: Status, cursor: Cursor | null) {
  const { rows } = await withUser(adminId, (tx) =>
    tx.execute<{
      id: string;
      first_names: string;
      paternal_surname: string | null;
      maternal_surname: string | null;
      national_id: string | null;
      email: string;
      role: Role;
      is_admin: boolean;
      invited: boolean;
      created_at: string;
    }>(sql`
      select * from app.list_accounts(
        ${status},
        ${cursor?.createdAt.toISOString() ?? null}::timestamptz,
        ${cursor?.id ?? null}::uuid,
        ${PAGE_SIZE + 1}
      )
    `),
  );
  const accounts = rows.slice(0, PAGE_SIZE).map(
    (row): ListedAccount => ({
      id: row.id,
      name: row.first_names,
      paternalSurname: row.paternal_surname,
      maternalSurname: row.maternal_surname,
      nationalId: row.national_id,
      email: row.email,
      role: row.role,
      isAdmin: row.is_admin,
      invited: row.invited,
      createdAt: new Date(row.created_at),
    }),
  );
  return { accounts, next: rows.length > PAGE_SIZE ? accounts[accounts.length - 1] : null };
}
