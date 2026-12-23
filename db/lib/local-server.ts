import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { LOCAL_DATABASE, localUrls } from "./local-urls.ts";
import { enableServerLogin, migrate } from "./migrate.ts";

type LocalServerOptions = { directory: string; port: number; keepData: boolean };

export type LocalServer = {
  adminUrl: string;
  serverUrl: string;
  applied: string[];
  stop: () => Promise<void>;
};

export async function startLocalServer(options: LocalServerOptions): Promise<LocalServer> {
  const { directory, port, keepData } = options;
  if (!keepData) {
    await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  const isNew = !existsSync(join(directory, "PG_VERSION"));

  const server = new EmbeddedPostgres({
    databaseDir: directory,
    port,
    user: "postgres",
    password: "postgres",
    persistent: true,
    autoRehydrateSymlinks: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
  });
  if (isNew) await server.initialise();
  await server.start();
  if (isNew) await server.createDatabase(LOCAL_DATABASE);

  const { adminUrl, serverUrl } = localUrls(port);
  const connection = { connectionString: adminUrl };
  const applied = await migrate(connection);
  await enableServerLogin(connection, serverUrl);
  return { adminUrl, serverUrl, applied, stop: () => server.stop() };
}
