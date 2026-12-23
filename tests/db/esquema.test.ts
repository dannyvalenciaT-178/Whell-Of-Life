import { getTableColumns, is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { inject } from "vitest";
import { describe, expect, test } from "vitest";
import { migrate } from "../../db/lib/migrate";
import * as schema from "@/db/schema";
import { AREAS } from "@/features/wheel/areas";
import { admin, server } from "./helpers";

describe("esquema", () => {
  test("el esquema de Drizzle coincide con las tablas reales", async () => {
    const tables = Object.values(schema).filter((value) => is(value, PgTable));
    expect(tables.length).toBeGreaterThan(5);
    for (const table of tables) {
      const config = getTableConfig(table);
      const { rows } = await admin.query<{ column_name: string; is_nullable: string }>(
        `select column_name, is_nullable from information_schema.columns
         where table_schema = $1 and table_name = $2`,
        [config.schema, config.name],
      );
      const real = rows.map((row) => `${row.column_name}:${row.is_nullable === "NO"}`).sort();
      const declared = Object.values(getTableColumns(table))
        .map((column) => `${column.name}:${column.notNull}`)
        .sort();
      expect(declared, config.name).toEqual(real);
    }
  });

  test("el catálogo de áreas coincide con el del código", async () => {
    const { rows } = await admin.query("select id, name from app.areas order by position");
    expect(rows).toEqual(AREAS.map(({ id, name }) => ({ id, name })));
  });

  test("volver a migrar no cambia nada", async () => {
    await expect(migrate({ connectionString: inject("adminUrl") })).resolves.toEqual([]);
  });

  test("todas las tablas de la aplicación tienen RLS", async () => {
    const { rows } = await admin.query(
      `select relname from pg_class
       where relnamespace = 'app'::regnamespace and relkind = 'r' and not relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });

  test("ninguna función de la aplicación queda abierta a cualquiera", async () => {
    const { rows } = await admin.query(
      `select p.proname from pg_proc p
       cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       where p.pronamespace = 'app'::regnamespace and a.grantee = 0`,
    );
    expect(rows).toEqual([]);
  });

  test("el servidor no lee ruedas sin identificar a la persona", async () => {
    await expect(server.query("select * from app.wheels")).rejects.toThrow(/permission denied/);
    await expect(server.query("select * from app.profiles")).rejects.toThrow(/permission denied/);
  });

  test("los roles no pueden saltarse RLS", async () => {
    const { rows } = await admin.query(
      `select rolname from pg_roles
       where rolname in ('wol_server', 'wol_member') and (rolbypassrls or rolsuper or rolcreaterole)`,
    );
    expect(rows).toEqual([]);
  });
});
