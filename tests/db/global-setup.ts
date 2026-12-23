import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { startLocalServer } from "../../db/lib/local-server";

declare module "vitest" {
  interface ProvidedContext {
    adminUrl: string;
    serverUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const server = await startLocalServer({
    directory: join(import.meta.dirname, "..", "..", ".local", "postgres-datos"),
    port: 54349,
    keepData: false,
  });
  project.provide("adminUrl", server.adminUrl);
  project.provide("serverUrl", server.serverUrl);
  return () => server.stop();
}
