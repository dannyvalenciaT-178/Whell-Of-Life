import { mkdir, rename, stat } from "node:fs/promises";
import { join } from "node:path";
import { readUrls } from "../lib/databases.ts";
import { runPgTool } from "../lib/pg-tools.ts";

const { adminUrl } = readUrls(process.env);
const directory = process.argv[2] ?? join(import.meta.dirname, "..", "..", ".local", "copias");
await mkdir(directory, { recursive: true });

const name = decodeURIComponent(new URL(adminUrl).pathname.slice(1));
const moment = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
const file = join(directory, `${name}-${moment}.dump`);
const unfinished = `${file}.parcial`;

await runPgTool(
  "pg_dump",
  [
    "--format=custom",
    "--no-owner",
    "--schema=identity",
    "--schema=app",
    "--schema=migrations",
    `--file=${unfinished}`,
  ],
  adminUrl,
  process.env.DATABASE_CA,
);
await rename(unfinished, file);

const { size } = await stat(file);
console.log(`Copia de ${name} guardada (${Math.ceil(size / 1024)} KB): ${file}`);
console.log("Contiene datos personales: guárdala cifrada y fuera de este equipo.");
