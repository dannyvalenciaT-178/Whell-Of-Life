import { connectionConfig } from "../../src/db/connection.ts";
import { prepareLocalDatabase, readUrls } from "../lib/databases.ts";
import { enableServerLogin, migrate } from "../lib/migrate.ts";

const { adminUrl, serverUrl } = readUrls(process.env);
if (await prepareLocalDatabase(adminUrl)) {
  const { host, pathname } = new URL(adminUrl);
  console.log(`Base ${pathname.slice(1)} creada en ${host}.`);
}

const connection = connectionConfig(adminUrl, process.env.DATABASE_CA);
const applied = await migrate(connection);
await enableServerLogin(connection, serverUrl);
console.log(applied.length ? `Aplicadas: ${applied.join(", ")}` : "La base ya estaba al día.");
