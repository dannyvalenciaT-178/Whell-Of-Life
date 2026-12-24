import { Client } from "pg";
import { connectionConfig } from "../../src/db/connection.ts";
import { newPasswordLink, PASSWORD_LINK_DAYS } from "../../src/features/auth/password-token.ts";

const email = process.argv[2]?.trim().toLowerCase();
const { APP_URL, MIGRATION_DATABASE_URL, DATABASE_CA } = process.env;
if (!email) throw new Error("Uso: npm run db:password -- correo@ejemplo.com");
if (!APP_URL) throw new Error("Falta APP_URL. Mira .env.example.");
if (!MIGRATION_DATABASE_URL) throw new Error("Falta MIGRATION_DATABASE_URL. Mira .env.example.");

const { url, identifier, expiresAt } = newPasswordLink(APP_URL);
const client = new Client(connectionConfig(MIGRATION_DATABASE_URL, DATABASE_CA));
await client.connect();
try {
  await client.query("begin");
  const { rows } = await client.query<{ id: string }>(
    "select id from identity.users where email = $1 for update",
    [email],
  );
  if (!rows[0]) throw new Error("No hay una cuenta con ese correo.");
  await client.query("delete from identity.verifications where value = $1", [rows[0].id]);
  await client.query(
    "insert into identity.verifications (identifier, value, expires_at) values ($1, $2, $3)",
    [identifier, rows[0].id, expiresAt],
  );
  await client.query("commit");
  console.log(`Enlace para la contraseña de ${email}. Sirve una vez y dura ${PASSWORD_LINK_DAYS} días:\n${url}`);
} finally {
  await client.end();
}
