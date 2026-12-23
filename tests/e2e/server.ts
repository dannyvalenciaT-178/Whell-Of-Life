import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { startLocalServer } from "../../db/lib/local-server.ts";
import { DATABASE_PORT, MAIL_DIR, PORT } from "./settings.ts";

const root = join(import.meta.dirname, "..", "..");
await rm(MAIL_DIR, { recursive: true, force: true });
const database = await startLocalServer({
  directory: join(root, ".local", "postgres-e2e"),
  port: DATABASE_PORT,
  keepData: false,
});

const next = spawn(
  process.execPath,
  [join(root, "node_modules", "next", "dist", "bin", "next"), "start", "--port", String(PORT)],
  {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      APP_URL: `http://localhost:${PORT}`,
      AUTH_SECRET: "clave-solo-para-pruebas-de-extremo-a-extremo",
      DATABASE_URL: database.serverUrl,
      DATABASE_CA: "",
      SMTP_URL: "",
      MAIL_DIR,
    },
  },
);

let stopping = false;
async function stop(code: number) {
  if (stopping) return;
  stopping = true;
  next.kill();
  await database.stop();
  process.exit(code);
}
next.on("exit", (code) => void stop(code ?? 1));
process.on("SIGINT", () => void stop(0));
process.on("SIGTERM", () => void stop(0));
