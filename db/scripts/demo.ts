import { demoUrls, prepareLocalDatabase } from "../lib/databases.ts";
import { DEMO_PASSWORD, fillDemo } from "../lib/demo-data.ts";
import { DEMO_DATABASE } from "../lib/local-urls.ts";
import { enableServerLogin, migrate } from "../lib/migrate.ts";

const { adminUrl, serverUrl } = demoUrls(process.env);
await prepareLocalDatabase(adminUrl, { recreate: true });

const connection = { connectionString: adminUrl };
await migrate(connection);
await enableServerLogin(connection, serverUrl);
const people = await fillDemo(adminUrl);

console.log(`Base ${DEMO_DATABASE} creada de cero en ${new URL(adminUrl).host}.`);
console.log(`Contraseña de todas las cuentas: ${DEMO_PASSWORD}`);
for (const { email, note } of people) console.log(`  ${email.padEnd(24)} ${note}`);
console.log("Para usarla: npm run dev:demo");
