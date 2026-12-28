import { connectionConfig } from "../../src/db/connection.ts";
import { PASSWORD_LINK_DAYS } from "../../src/features/auth/password-token.ts";
import { prepareLocalDatabase, readUrls } from "../lib/databases.ts";
import { createFirstAdmin, readFirstAdmin } from "../lib/first-admin.ts";
import { enableServerLogin, migrate } from "../lib/migrate.ts";

const { adminUrl, serverUrl } = readUrls(process.env);
const person = readFirstAdmin(process.env);
if (await prepareLocalDatabase(adminUrl)) {
  const { host, pathname } = new URL(adminUrl);
  console.log(`Base ${pathname.slice(1)} creada en ${host}.`);
}

const connection = connectionConfig(adminUrl, process.env.DATABASE_CA);
const applied = await migrate(connection);
await enableServerLogin(connection, serverUrl);
console.log(applied.length ? `Aplicadas: ${applied.join(", ")}` : "La base ya estaba al día.");

const admin = await createFirstAdmin(connection, person);
if (admin.status === "created") {
  console.log(
    `Administrador creado: ${person?.email}. Crea tu contraseña con este enlace, que sirve una vez y dura ${PASSWORD_LINK_DAYS} días:\n${admin.url}`,
  );
} else if (admin.status === "missing") {
  console.log("No hay administrador. Define ADMIN_EMAIL y sus datos, y vuelve a migrar.");
} else if (admin.status === "taken") {
  console.error(
    "No se creó el administrador: ya hay una cuenta con ese correo o carnet. Si es tuya, usa db:admin.",
  );
  process.exitCode = 1;
}
