import { createHash } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, inject, test } from "vitest";
import { createFirstAdmin, readFirstAdmin } from "../../db/lib/first-admin";
import { migrate } from "../../db/lib/migrate";
import { admin } from "./helpers";

const DATABASE = "primer_admin";
const ENV = {
  APP_URL: "https://rueda.test/",
  ADMIN_EMAIL: " Admin@Ejemplo.test ",
  ADMIN_FIRST_NAMES: "Ana  María",
  ADMIN_PATERNAL_SURNAME: "Rojas",
  ADMIN_NATIONAL_ID: "1.234.567-1b",
};

const url = new URL(inject("adminUrl"));
url.pathname = `/${DATABASE}`;
const connection = { connectionString: url.toString() };
const client = new Client(connection);

beforeAll(async () => {
  await admin.query(`create database ${DATABASE} template template0`);
  await migrate(connection);
  await client.connect();
}, 30_000);

afterAll(() => client.end());

async function accounts() {
  const { rows } = await client.query(
    `select u.first_names, u.paternal_surname, u.maternal_surname, u.national_id, u.email,
            p.status, p.is_admin
     from identity.users u join app.profiles p on p.id = u.id order by u.created_at`,
  );
  return rows;
}

describe("datos del primer administrador", () => {
  test("sin ADMIN_EMAIL no hay a quién crear", () => {
    expect(readFirstAdmin({})).toBeNull();
  });

  test.each([
    ["ADMIN_EMAIL", "sin-arroba"],
    ["ADMIN_FIRST_NAMES", ""],
    ["ADMIN_PATERNAL_SURNAME", ""],
    ["ADMIN_NATIONAL_ID", "abc"],
    ["APP_URL", ""],
  ])("avisa si %s no sirve", (variable, value) => {
    expect(() => readFirstAdmin({ ...ENV, [variable]: value })).toThrow(variable);
  });
});

describe("primer administrador al migrar", () => {
  test("sin datos solo avisa", async () => {
    await expect(createFirstAdmin(connection, null)).resolves.toEqual({ status: "missing" });
    expect(await accounts()).toEqual([]);
  });

  test("no asciende una cuenta que ya usa ese correo", async () => {
    await client.query(
      `insert into identity.users (first_names, paternal_surname, email)
       values ('Otra', 'Persona', 'admin@ejemplo.test')`,
    );
    await expect(createFirstAdmin(connection, readFirstAdmin(ENV))).resolves.toEqual({
      status: "taken",
    });
    expect(await accounts()).toMatchObject([{ status: "pending", is_admin: false }]);
    await client.query("delete from identity.users");
  });

  test("dos migraciones a la vez crean uno solo, activo y con su enlace", async () => {
    const person = readFirstAdmin(ENV);
    const results = await Promise.all([
      createFirstAdmin(connection, person),
      createFirstAdmin(connection, person),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["created", "exists"]);
    expect(await accounts()).toEqual([
      {
        first_names: "Ana María",
        paternal_surname: "Rojas",
        maternal_surname: null,
        national_id: "1234567-1B",
        email: "admin@ejemplo.test",
        status: "active",
        is_admin: true,
      },
    ]);

    const created = results.find((result) => result.status === "created");
    const link = new URL(created && "url" in created ? created.url : "");
    expect(link.origin + link.pathname).toBe("https://rueda.test/restablecer");
    const { rows } = await client.query("select identifier from identity.verifications");
    const token = link.searchParams.get("token");
    expect(rows).toEqual([
      { identifier: createHash("sha256").update(`reset-password:${token}`).digest("base64url") },
    ]);
  });

  test("si ya hay administrador no crea otro", async () => {
    const other = readFirstAdmin({ ...ENV, ADMIN_EMAIL: "otro@ejemplo.test", ADMIN_NATIONAL_ID: "7654321" });
    await expect(createFirstAdmin(connection, other)).resolves.toEqual({ status: "exists" });
    expect(await accounts()).toHaveLength(1);
  });
});
