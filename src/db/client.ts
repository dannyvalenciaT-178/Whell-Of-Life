import "server-only";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { serverEnv } from "@/lib/env";
import { connectionConfig } from "./connection";
import * as schema from "./schema";

function createDatabase() {
  const { DATABASE_URL, DATABASE_CA } = serverEnv();
  const pool = new Pool({
    ...connectionConfig(DATABASE_URL, DATABASE_CA),
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", (error) => console.error("Conexión inactiva perdida:", error.message));
  return drizzle(pool, { schema });
}

type Database = ReturnType<typeof createDatabase>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const store = globalThis as typeof globalThis & { wheelOfLifeDatabase?: Database };

export function getDatabase(): Database {
  return (store.wheelOfLifeDatabase ??= createDatabase());
}

function asMember<T>(userId: string, run: (tx: Transaction) => Promise<T>): Promise<T> {
  return getDatabase().transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.user_id', ${userId}, true), set_config('role', 'wol_member', true)`,
    );
    return run(tx);
  });
}

export function withUser<T>(userId: string, run: (tx: Transaction) => Promise<T>): Promise<T> {
  if (!userId) throw new Error("withUser necesita una persona identificada.");
  return asMember(userId, run);
}

export function withVisitor<T>(run: (tx: Transaction) => Promise<T>): Promise<T> {
  return asMember("", run);
}
