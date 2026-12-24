import { sql } from "drizzle-orm";
import { withUser } from "@/db/client";
import { requireAccount } from "@/features/auth/account";
import { t } from "@/i18n";
import { today } from "@/i18n/dates";

export async function GET() {
  const account = await requireAccount();
  const { rows } = await withUser(account.id, (tx) =>
    tx.execute<{ data: unknown }>(sql`select app.export_my_data() as data`),
  );
  return new Response(JSON.stringify(rows[0].data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${t.account.page.data.fileName}-${today()}.json"`,
      "cache-control": "private, no-store",
    },
  });
}
