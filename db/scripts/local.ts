import { join } from "node:path";
import { startLocalServer } from "../lib/local-server.ts";
import { LOCAL_PORT } from "../lib/local-urls.ts";

const server = await startLocalServer({
  directory: join(import.meta.dirname, "..", "..", ".local", "postgres"),
  port: LOCAL_PORT,
  keepData: true,
});
console.log(`PostgreSQL local en el puerto ${LOCAL_PORT}. Ctrl+C para detenerlo.`);
console.log(server.applied.length ? `Aplicadas: ${server.applied.join(", ")}` : "Base al día.");

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    await server.stop();
    process.exit(0);
  });
}
setInterval(() => {}, 60_000);
