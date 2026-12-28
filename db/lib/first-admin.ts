import { Client } from "pg";
import type { ConnectionConfig } from "../../src/db/connection.ts";
import { findPersonError, readPerson, type PersonData } from "../../src/features/auth/person.ts";
import { savePasswordLink } from "./password-link.ts";

type Environment = Record<string, string | undefined>;

export type FirstAdmin = PersonData & { email: string; appUrl: string };

export type FirstAdminResult =
  | { status: "exists" | "missing" | "taken" }
  | { status: "created"; url: string };

const LOCK_KEY = 7_231_905;

const VARIABLES = {
  name: "ADMIN_FIRST_NAMES",
  paternalSurname: "ADMIN_PATERNAL_SURNAME",
  maternalSurname: "ADMIN_MATERNAL_SURNAME",
  nationalId: "ADMIN_NATIONAL_ID",
} as const satisfies Record<keyof PersonData, string>;

const PROBLEMS = {
  names: VARIABLES.name,
  surname: `${VARIABLES.paternalSurname} o ${VARIABLES.maternalSurname}`,
  national_id: VARIABLES.nationalId,
};

export function readFirstAdmin(env: Environment): FirstAdmin | null {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ADMIN_EMAIL no es un correo.");
  const person = readPerson((field) => env[VARIABLES[field]] ?? "");
  const problem = findPersonError(person);
  if (problem) throw new Error(`Falta o no es válido: ${PROBLEMS[problem]}. Mira .env.example.`);
  const appUrl = env.APP_URL?.trim().replace(/\/+$/, "");
  if (!appUrl) throw new Error("Falta APP_URL. Mira .env.example.");
  return { ...person, email, appUrl };
}

export async function createFirstAdmin(
  connection: ConnectionConfig,
  person: FirstAdmin | null,
): Promise<FirstAdminResult> {
  const client = new Client(connection);
  await client.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock($1)", [LOCK_KEY]);
    const { rowCount } = await client.query("select from app.profiles where is_admin limit 1");
    if (rowCount) return { status: "exists" };
    if (!person) return { status: "missing" };

    const { rows } = await client.query<{ id: string }>(
      `insert into identity.users
         (first_names, paternal_surname, maternal_surname, national_id, email)
       values ($1, nullif($2, ''), nullif($3, ''), $4, $5)
       on conflict do nothing
       returning id`,
      [person.name, person.paternalSurname, person.maternalSurname, person.nationalId, person.email],
    );
    if (!rows[0]) return { status: "taken" };
    await client.query(
      "update app.profiles set is_admin = true, status = 'active', approved_at = now() where id = $1",
      [rows[0].id],
    );
    const url = await savePasswordLink(client, rows[0].id, person.appUrl);
    await client.query("commit");
    return { status: "created", url };
  } finally {
    await client.end();
  }
}
