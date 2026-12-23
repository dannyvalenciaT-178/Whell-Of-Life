import { describe, expect, test } from "vitest";
import { demoUrls } from "../../db/lib/databases";

const local = {
  MIGRATION_DATABASE_URL: "postgres://postgres:a%40b%23c@127.0.0.1:5432/wheel_of_life",
  DATABASE_URL: "postgres://wol_server:clave@127.0.0.1:5432/wheel_of_life",
};
const remote = "postgres://postgres:clave@db.ejemplo.com:5432/wheel_of_life?sslmode=require";

describe("base de demostración", () => {
  test("usa el servidor de .env y solo cambia la base", () => {
    expect(demoUrls(local)).toEqual({
      adminUrl: "postgres://postgres:a%40b%23c@127.0.0.1:5432/wheel_of_life_demo",
      serverUrl: "postgres://wol_server:clave@127.0.0.1:5432/wheel_of_life_demo",
    });
  });

  test.each(["MIGRATION_DATABASE_URL", "DATABASE_URL"])("se niega si %s es remota", (name) => {
    expect(() => demoUrls({ ...local, [name]: remote })).toThrow("solo se crea en este equipo");
  });

  test("pide las variables que faltan", () => {
    expect(() => demoUrls({})).toThrow("Faltan");
  });
});
