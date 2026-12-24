import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDatabase } from "@/db/client";

export async function GET() {
  await connection();
  try {
    await getDatabase().execute(sql`select 1`);
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
