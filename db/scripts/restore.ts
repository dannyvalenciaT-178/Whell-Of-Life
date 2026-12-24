import { existsSync } from "node:fs";
import { Client } from "pg";
import { connectionConfig } from "../../src/db/connection.ts";
import { prepareLocalDatabase, readUrls } from "../lib/databases.ts";
import { enableServerLogin } from "../lib/migrate.ts";
import { runPgTool } from "../lib/pg-tools.ts";

const file = process.argv[2];
if (!file || !existsSync(file)) throw new Error("Uso: npm run db:restore -- ruta/de/la/copia.dump");

const { adminUrl, serverUrl } = readUrls(process.env);
const certificate = process.env.DATABASE_CA;
await prepareLocalDatabase(adminUrl);
const connection = connectionConfig(adminUrl, certificate);

const client = new Client(connection);
await client.connect();
try {
  const { rowCount } = await client.query(
    "select from pg_namespace where nspname in ('identity', 'app', 'migrations')",
  );
  if (rowCount) {
    throw new Error("La base de destino ya tiene datos. Restaura solo en una base vacía.");
  }
  for (const role of ["wol_member", "wol_server"]) {
    const found = await client.query("select from pg_roles where rolname = $1", [role]);
    if (!found.rowCount) await client.query(`create role ${role} nologin noinherit`);
  }
  await client.query("grant wol_member to wol_server");

  const { pathname } = new URL(adminUrl);
  await runPgTool(
    "pg_restore",
    [
      "--no-owner",
      "--exit-on-error",
      "--single-transaction",
      `--dbname=${decodeURIComponent(pathname.slice(1))}`,
      file,
    ],
    adminUrl,
    certificate,
  );
  await enableServerLogin(connection, serverUrl);

  const { rows } = await client.query(
    `select (select count(*) from identity.users) as accounts,
            (select count(*) from app.wheels) as wheels,
            (select max(name) from migrations.applied) as migration`,
  );
  const [{ accounts, wheels, migration }] = rows;
  console.log(`Restaurada: ${accounts} cuentas, ${wheels} ruedas, hasta ${migration}.`);
} finally {
  await client.end();
}
