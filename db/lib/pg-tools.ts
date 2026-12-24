import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isLocalUrl } from "../../src/db/connection.ts";

const WINDOWS_ROOT = "C:\\Program Files\\PostgreSQL";

function findTool(name: string): string {
  if (process.env.PG_BIN) return join(process.env.PG_BIN, name);
  if (process.platform !== "win32" || !existsSync(WINDOWS_ROOT)) return name;
  const [newest] = readdirSync(WINDOWS_ROOT)
    .filter((version) => existsSync(join(WINDOWS_ROOT, version, "bin", `${name}.exe`)))
    .sort((a, b) => Number(b) - Number(a));
  return newest ? join(WINDOWS_ROOT, newest, "bin", `${name}.exe`) : name;
}

export async function runPgTool(
  name: "pg_dump" | "pg_restore",
  args: readonly string[],
  url: string,
  certificate?: string,
): Promise<void> {
  const { hostname, port, username, password, pathname, searchParams } = new URL(url);
  const directory = await mkdtemp(join(tmpdir(), "wheel-of-life-"));
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PGHOST: hostname.replace(/^\[|\]$/g, ""),
    PGPORT: port || "5432",
    PGUSER: decodeURIComponent(username),
    PGPASSWORD: decodeURIComponent(password),
    PGDATABASE: decodeURIComponent(pathname.slice(1)),
    PGSSLMODE: searchParams.get("sslmode") ?? (isLocalUrl(url) ? "prefer" : "verify-full"),
  };
  try {
    if (certificate) {
      env.PGSSLMODE = "verify-full";
      env.PGSSLROOTCERT = join(directory, "ca.pem");
      await writeFile(env.PGSSLROOTCERT, certificate.replaceAll("\\n", "\n"));
    }
    await new Promise<void>((resolve, reject) => {
      const tool = spawn(findTool(name), args, { env, stdio: ["ignore", "inherit", "inherit"] });
      tool.on("error", () =>
        reject(new Error(`No se encontró ${name}. Indica su carpeta en la variable PG_BIN.`)),
      );
      tool.on("exit", (code) =>
        code === 0 ? resolve() : reject(new Error(`${name} terminó con el código ${code}.`)),
      );
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
