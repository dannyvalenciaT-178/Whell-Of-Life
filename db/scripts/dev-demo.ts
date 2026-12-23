import { spawn } from "node:child_process";
import { join } from "node:path";
import { demoUrls } from "../lib/databases.ts";
import { DEMO_DATABASE } from "../lib/local-urls.ts";

const root = join(import.meta.dirname, "..", "..");
const { adminUrl, serverUrl } = demoUrls(process.env);

console.log(`Usando la base ${DEMO_DATABASE}.`);
const next = spawn(
  process.execPath,
  [join(root, "node_modules", "next", "dist", "bin", "next"), "dev", ...process.argv.slice(2)],
  {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: serverUrl,
      MIGRATION_DATABASE_URL: adminUrl,
      DATABASE_CA: "",
      SMTP_URL: "",
    },
  },
);
next.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => next.kill(signal));
