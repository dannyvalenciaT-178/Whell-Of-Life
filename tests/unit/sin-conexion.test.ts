import "fake-indexeddb/auto";
import { beforeEach, describe, expect, test } from "vitest";
import { initials } from "@/features/auth/person";
import { returnPath } from "@/features/offline/return-path";
import { deleteLastWheel, loadLastWheel, saveLastWheel } from "@/offline/db";

describe("volver después de estar sin conexión", () => {
  const page = "https://rueda.test/sin-conexion";

  test("conserva la ruta y sus filtros", () => {
    expect(returnPath(`${page}?volver=${encodeURIComponent("/equipos/1?area=salud")}`)).toBe(
      "/equipos/1?area=salud",
    );
  });

  test.each(["", "?volver=https://otro.test/x", "?volver=//otro.test", "?volver=javascript:alert(1)"])(
    "no sale del sitio: %s",
    (query) => expect(returnPath(page + query)).toBe("/"),
  );
});

describe("última rueda en el dispositivo", () => {
  const wheel = (takenAt: number, userId = "a") => ({ userId, takenAt, scores: {} });
  beforeEach(deleteLastWheel);

  test("abrir una rueda antigua no reemplaza la última", async () => {
    await saveLastWheel(wheel(2), false);
    await saveLastWheel(wheel(1), true);
    expect((await loadLastWheel())?.takenAt).toBe(2);
    await saveLastWheel(wheel(3), true);
    expect((await loadLastWheel())?.takenAt).toBe(3);
  });

  test("la de otra cuenta sí se reemplaza", async () => {
    await saveLastWheel(wheel(5, "a"), false);
    await saveLastWheel(wheel(1, "b"), true);
    expect(await loadLastWheel()).toMatchObject({ userId: "b", takenAt: 1 });
  });

  test("al eliminar la última rueda queda la anterior", async () => {
    await saveLastWheel(wheel(5), false);
    await saveLastWheel(wheel(4), false);
    expect((await loadLastWheel())?.takenAt).toBe(4);
  });
});

test("las iniciales usan el apellido que exista", () => {
  expect(initials({ name: "ángela", paternalSurname: "", maternalSurname: "Quispe" })).toBe("ÁQ");
  expect(initials({ name: "Luis", paternalSurname: "Rojas", maternalSurname: "Paz" })).toBe("LR");
});
