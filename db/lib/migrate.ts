import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Client } from "pg";
import type { ConnectionConfig } from "../../src/db/connection.ts";

const MIGRATIONS_DIR = join(import.meta.dirname, "..", "migrations");
const LOCK_KEY = 7_231_904;
const SERVER_ROLE = "wol_server";

type Migration = { name: string; sql: string; checksum: string };

async function readMigrations(): Promise<Migration[]> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith(".sql")).sort();
  return Promise.all(
    files.map(async (name) => {
      const sql = (await readFile(join(MIGRATIONS_DIR, name), "utf8")).replaceAll("\r\n", "\n");
      return { name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
    }),
  );
}

export async function migrate(connection: ConnectionConfig): Promise<string[]> {
  const migrations = await readMigrations();
  const client = new Client(connection);
  await client.connect();
  const applied: string[] = [];
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query("create schema if not exists migrations");
    await client.query(`
      create table if not exists migrations.applied (
        name text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      )
    `);
    const { rows } = await client.query<{ name: string; checksum: string }>(
      "select name, checksum from migrations.applied",
    );
    const known = new Map(rows.map((row) => [row.name, row.checksum]));

    for (const migration of migrations) {
      const checksum = known.get(migration.name);
      if (checksum === migration.checksum) continue;
      if (checksum) {
        throw new Error(`${migration.name} cambió después de aplicarse. Crea una migración nueva.`);
      }
      try {
        await client.query("begin");
        await client.query(migration.sql);
        await client.query("insert into migrations.applied (name, checksum) values ($1, $2)", [
          migration.name,
          migration.checksum,
        ]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw new Error(`Falló ${migration.name}; no se aplicó nada de ella.`, { cause: error });
      }
      applied.push(migration.name);
    }
    return applied;
  } finally {
    await client.end();
  }
}

function scramVerifier(password: string): string {
  const iterations = 4096;
  const salt = randomBytes(16);
  const salted = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const hmac = (text: string) => createHmac("sha256", salted).update(text).digest();
  const storedKey = createHash("sha256").update(hmac("Client Key")).digest("base64");
  const serverKey = hmac("Server Key").toString("base64");
  return `SCRAM-SHA-256$${iterations}:${salt.toString("base64")}$${storedKey}:${serverKey}`;
}

export async function enableServerLogin(
  connection: ConnectionConfig,
  serverUrl: string,
): Promise<void> {
  const { username, password } = new URL(serverUrl);
  if (decodeURIComponent(username).split(".")[0] !== SERVER_ROLE || !password) {
    throw new Error(`DATABASE_URL debe usar el rol ${SERVER_ROLE} y una contraseña.`);
  }
  const client = new Client(connection);
  await client.connect();
  try {
    const verifier = client.escapeLiteral(scramVerifier(decodeURIComponent(password)));
    await client.query(`alter role ${SERVER_ROLE} login password ${verifier}`);
  } finally {
    await client.end();
  }
}
