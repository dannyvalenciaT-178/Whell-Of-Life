import { describe, expect, test } from "vitest";
import { admin, createPerson, createWheel, query } from "./helpers";

const save = (id: string, scores: unknown) =>
  query(id, "select app.save_initial_wheel($1) as id", [JSON.stringify(scores)]);

const SCORES = [
  { areaId: "salud", current: 6, desired: 9, goal: null },
  { areaId: "amor", current: null, desired: null, goal: 0 },
];

describe("rueda inicial", () => {
  test("una cuenta pendiente guarda una, y solo una", async () => {
    const person = await createPerson({ status: "pending" });
    await save(person.id, SCORES);
    const { rows } = await query(
      person.id,
      `select w.status, w.visibility, s.area_id, s.current_score, s.desired_score, s.goal_score
       from app.wheels w join app.wheel_scores s on s.wheel_id = w.id order by s.area_id desc`,
    );
    const wheel = { status: "saved", visibility: "private" };
    expect(rows).toEqual([
      { ...wheel, area_id: "salud", current_score: 6, desired_score: 9, goal_score: null },
      { ...wheel, area_id: "amor", current_score: null, desired_score: null, goal_score: 0 },
    ]);
    await expect(save(person.id, SCORES)).rejects.toThrow("wheel_exists");
  });

  test("dos envíos simultáneos crean una sola", async () => {
    const { id } = await createPerson({ status: "pending" });
    const results = await Promise.allSettled([save(id, SCORES), save(id, SCORES)]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  test("rechaza ruedas vacías, puntajes imposibles y áreas inventadas", async () => {
    const { id } = await createPerson({ status: "pending" });
    await expect(save(id, [])).rejects.toThrow("wheel_empty");
    await expect(save(id, [{ areaId: "amor", goal: 5 }])).rejects.toThrow("wheel_empty");
    await expect(save(id, [{ areaId: "amor", current: 11 }])).rejects.toThrow(/current/);
    await expect(save(id, [{ areaId: "hogar", current: 5 }])).rejects.toThrow(/foreign key/);
    const { rows } = await admin.query("select id from app.wheels where user_id = $1", [id]);
    expect(rows).toEqual([]);
  });

  test("rechazadas, suspendidas y visitantes no guardan", async () => {
    for (const status of ["rejected", "suspended"]) {
      const { id } = await createPerson({ status });
      await expect(save(id, SCORES)).rejects.toThrow("not_allowed");
    }
    await expect(save("", SCORES)).rejects.toThrow("not_allowed");
  });
});

describe("acceso a ruedas", () => {
  test("nadie ve las ajenas: ni coach, ni administrador, ni visitante", async () => {
    const owner = await createPerson();
    const wheel = await createWheel(owner.id);
    const others = [
      (await createPerson()).id,
      (await createPerson({ role: "coach" })).id,
      (await createPerson({ isAdmin: true })).id,
      "",
    ];
    for (const id of others) {
      const wheels = await query(id, "select id from app.wheels where id = $1", [wheel]);
      const scores = await query(id, "select * from app.wheel_scores where wheel_id = $1", [wheel]);
      expect([...wheels.rows, ...scores.rows]).toEqual([]);
    }
    expect((await query(owner.id, "select id from app.wheels")).rows).toEqual([{ id: wheel }]);
  });

  test("solo una cuenta activa crea ruedas", async () => {
    const insert = "insert into app.wheels (user_id) values ($1)";
    for (const status of ["pending", "rejected", "suspended"]) {
      const { id } = await createPerson({ status });
      await expect(query(id, insert, [id])).rejects.toThrow(/row-level security/);
    }
    const active = await createPerson();
    const other = await createPerson();
    await expect(query(active.id, insert, [other.id])).rejects.toThrow(/row-level security/);
    await query(active.id, insert, [active.id]);
    await expect(query(active.id, insert, [active.id])).rejects.toThrow(/wheels_one_draft/);
  });

  test("una cuenta suspendida deja de leer sus ruedas", async () => {
    const person = await createPerson({ status: "suspended" });
    await createWheel(person.id);
    expect((await query(person.id, "select id from app.wheels")).rows).toEqual([]);
  });

  test("una pendiente no toca su rueda", async () => {
    const person = await createPerson({ status: "pending" });
    const wheel = await createWheel(person.id);
    const changed = await query(person.id, "update app.wheels set title = 'x'");
    const removed = await query(person.id, "delete from app.wheels");
    expect([changed.rowCount, removed.rowCount]).toEqual([0, 0]);
    expect((await query(person.id, "select id from app.wheels")).rows).toEqual([{ id: wheel }]);
  });
});

describe("una rueda guardada es una foto", () => {
  test("cambia título y visibilidad, pero no puntajes ni fecha", async () => {
    const { id } = await createPerson();
    const wheel = await createWheel(id);
    await query(id, "update app.wheels set title = 'Enero', visibility = 'team'");
    const scores = await query(id, "update app.wheel_scores set current_score = 10");
    expect(scores.rowCount).toBe(0);
    await expect(
      query(id, "update app.wheels set status = 'draft', taken_at = null"),
    ).rejects.toThrow("wheel_is_saved");
    await expect(
      query(id, "insert into app.wheel_scores (wheel_id, area_id) values ($1, 'amor')", [wheel]),
    ).rejects.toThrow(/row-level security/);
  });

  test("el borrador sí se edita, y borrar la rueda borra sus puntajes", async () => {
    const { id } = await createPerson();
    const wheel = await createWheel(id, "draft");
    const scores = await query(id, "update app.wheel_scores set current_score = 10");
    expect(scores.rowCount).toBe(1);
    await query(id, "delete from app.wheels");
    const left = await admin.query("select * from app.wheel_scores where wheel_id = $1", [wheel]);
    expect(left.rows).toEqual([]);
  });
});
