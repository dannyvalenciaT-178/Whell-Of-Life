import { Client } from "pg";
import { isLocalUrl } from "../../src/db/connection.ts";
import { DEMO_DATABASE } from "./local-urls.ts";

type Environment = Record<string, string | undefined>;

export function readUrls(env: Environment) {
  const { MIGRATION_DATABASE_URL: adminUrl, DATABASE_URL: serverUrl } = env;
  if (!adminUrl || !serverUrl) {
    throw new Error("Faltan MIGRATION_DATABASE_URL y DATABASE_URL en .env. Mira .env.example.");
  }
  return { adminUrl, serverUrl };
}

function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

export function demoUrls(env: Environment) {
  const { adminUrl, serverUrl } = readUrls(env);
  if (!isLocalUrl(adminUrl) || !isLocalUrl(serverUrl)) {
    throw new Error("La base de demostración solo se crea en este equipo, y .env apunta a otro.");
  }
  return {
    adminUrl: withDatabase(adminUrl, DEMO_DATABASE),
    serverUrl: withDatabase(serverUrl, DEMO_DATABASE),
  };
}

function explain(cause: unknown, url: string): Error {
  const { host } = new URL(url);
  const code = (cause as { code?: string }).code;
  if (code === "28P01") {
    return new Error(
      `PostgreSQL (${host}) rechazó la contraseña de MIGRATION_DATABASE_URL. Revísala en .env.`,
      { cause },
    );
  }
  if (code === "ECONNREFUSED") {
    return new Error(`Ningún PostgreSQL responde en ${host}. Revisa que esté iniciado.`, { cause });
  }
  return cause as Error;
}

export async function prepareLocalDatabase(
  adminUrl: string,
  options: { recreate?: boolean } = {},
): Promise<boolean> {
  if (!isLocalUrl(adminUrl)) return false;
  const name = decodeURIComponent(new URL(adminUrl).pathname.slice(1));
  const client = new Client({ connectionString: withDatabase(adminUrl, "postgres") });
  try {
    await client.connect();
  } catch (cause) {
    throw explain(cause, adminUrl);
  }
  try {
    const database = client.escapeIdentifier(name);
    if (options.recreate) await client.query(`drop database if exists ${database} with (force)`);
    const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (rowCount) return false;
    await client.query(`create database ${database} template template0 encoding 'UTF8'`);
    return true;
  } finally {
    await client.end();
  }
}
