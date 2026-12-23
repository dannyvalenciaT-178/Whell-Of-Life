import { randomUUID } from "node:crypto";
import { describe, expect, test } from "vitest";
import { admin, createPerson, createWheel, query } from "./helpers";

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

const saveDraft = async (id: string, current: number | null, at: Date) =>
  (
    await query(id, "select app.save_draft($1, $2) as accepted", [
      JSON.stringify([{ areaId: "salud", current, desired: null, goal: null }]),
      at,
    ])
  ).rows[0].accepted;

const saveWheel = (id: string, wheel: string, current: number | null, at: Date, draft = true) =>
  query(id, "select app.save_wheel($1, $2, $3, $4)", [
    wheel,
    JSON.stringify([{ areaId: "salud", current, desired: null, goal: null }]),
    at,
    draft,
  ]);

const wheelsOf = async (id: string) =>
  (
    await admin.query(
      `select w.status, s.current_score as score from app.wheels w
       left join app.wheel_scores s on s.wheel_id = w.id
       where w.user_id = $1 order by w.created_at, w.status`,
      [id],
    )
  ).rows;

describe("borrador en el servidor", () => {
  test("gana el cambio más reciente, llegue en el orden que llegue", async () => {
    const { id } = await createPerson();
    expect(await saveDraft(id, 5, minutesAgo(5))).toBe(true);
    expect(await saveDraft(id, 8, minutesAgo(1))).toBe(true);
    expect(await saveDraft(id, 3, minutesAgo(3))).toBe(false);
    expect(await wheelsOf(id)).toEqual([{ status: "draft", score: 8 }]);
  });

  test("un reloj adelantado no bloquea a los demás dispositivos", async () => {
    const { id } = await createPerson();
    expect(await saveDraft(id, 5, minutesAgo(-600))).toBe(true);
    expect(await saveDraft(id, 6, new Date(Date.now() + 1000))).toBe(true);
    expect(await wheelsOf(id)).toEqual([{ status: "draft", score: 6 }]);
  });

  test("vaciarlo lo borra", async () => {
    const { id } = await createPerson();
    await saveDraft(id, 5, minutesAgo(5));
    await saveDraft(id, null, minutesAgo(1));
    expect(await wheelsOf(id)).toEqual([]);
  });

  test("solo para cuentas activas", async () => {
    for (const status of ["pending", "rejected", "suspended"]) {
      const { id } = await createPerson({ status });
      await expect(saveDraft(id, 5, minutesAgo(1))).rejects.toThrow("not_allowed");
    }
    await expect(saveDraft("", 5, minutesAgo(1))).rejects.toThrow("not_allowed");
  });
});

describe("guardar la foto", () => {
  test("convierte el borrador y un reintento no la duplica", async () => {
    const { id } = await createPerson();
    const wheel = randomUUID();
    await saveDraft(id, 7, minutesAgo(1));
    await saveWheel(id, wheel, 7, minutesAgo(1));
    await saveWheel(id, wheel, 7, minutesAgo(1));
    expect(await wheelsOf(id)).toEqual([{ status: "saved", score: 7 }]);
  });

  test("una copia atrasada no resucita el borrador ya guardado", async () => {
    const { id } = await createPerson();
    await saveWheel(id, randomUUID(), 7, minutesAgo(1));
    expect(await saveDraft(id, 6, minutesAgo(2))).toBe(false);
    expect(await saveDraft(id, 9, new Date())).toBe(true);
    expect(await wheelsOf(id)).toEqual([
      { status: "saved", score: 7 },
      { status: "draft", score: 9 },
    ]);
  });

  test("guardar la rueda del dispositivo respeta el borrador en curso", async () => {
    const { id } = await createPerson();
    await saveDraft(id, 4, minutesAgo(5));
    await saveWheel(id, randomUUID(), 9, new Date(), false);
    expect(await saveDraft(id, 5, minutesAgo(3))).toBe(true);
    expect(await wheelsOf(id)).toEqual([
      { status: "draft", score: 5 },
      { status: "saved", score: 9 },
    ]);
  });

  test("rechaza ruedas vacías, cuentas no activas e identificadores ajenos", async () => {
    const { id } = await createPerson();
    await expect(saveWheel(id, randomUUID(), null, new Date())).rejects.toThrow("wheel_empty");
    const pending = await createPerson({ status: "pending" });
    await expect(saveWheel(pending.id, randomUUID(), 5, new Date())).rejects.toThrow("not_allowed");
    const foreign = await createWheel((await createPerson()).id);
    await expect(saveWheel(id, foreign, 5, new Date())).rejects.toThrow(/duplicate key/);
    expect(await wheelsOf(id)).toEqual([]);
  });

  test("solo su dueño la borra", async () => {
    const owner = await createPerson();
    const other = await createPerson();
    const wheel = await createWheel(owner.id);
    const remove = "delete from app.wheels where id = $1";
    expect((await query(other.id, remove, [wheel])).rowCount).toBe(0);
    expect((await query(owner.id, remove, [wheel])).rowCount).toBe(1);
  });
});
