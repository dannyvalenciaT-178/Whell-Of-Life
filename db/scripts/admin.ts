import { Client } from "pg";
import { connectionConfig } from "../../src/db/connection.ts";

const email = process.argv[2]?.trim().toLowerCase();
const { MIGRATION_DATABASE_URL, DATABASE_CA } = process.env;
if (!email) throw new Error("Uso: npm run db:admin -- correo@ejemplo.com");
if (!MIGRATION_DATABASE_URL) throw new Error("Falta MIGRATION_DATABASE_URL. Mira .env.example.");

const client = new Client(connectionConfig(MIGRATION_DATABASE_URL, DATABASE_CA));
await client.connect();
try {
  const { rowCount } = await client.query(
    `update app.profiles p
     set is_admin = true, status = 'active', approved_at = coalesce(p.approved_at, now())
     from identity.users u
     where u.id = p.id and u.email = $1`,
    [email],
  );
  if (!rowCount) throw new Error("No hay una cuenta con ese correo. Regístrala primero en la aplicación.");
  console.log(`${email} ya es administrador del sistema.`);
} finally {
  await client.end();
}
