import { randomUUID } from "node:crypto";
import { describe, expect, test } from "vitest";
import { admin, createPerson, createWheel, query } from "./helpers";

const addActivity = async (userId: string, title = "Caminar", area = "salud") =>
  (await query(userId, "select app.add_activity($1, $2, null) as id", [area, title])).rows[0]
    .id as string;

type Goal = {
  mode?: "sum" | "latest";
  start?: number | null;
  target?: number;
  cadence?: string;
  from?: number;
  to?: number | null;
};

const today = async () =>
  (await admin.query("select (now() at time zone 'America/La_Paz')::date::text as day")).rows[0]
    .day as string;

const daysFrom = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

async function addGoal(userId: string, activityId: string, goal: Goal = {}) {
  const { mode = "sum", start = null, target = 300, cadence = "once", from = 0, to = null } = goal;
  const now = await today();
  const { rows } = await query(
    userId,
    `insert into app.goals (activity_id, title, metric_unit, tracking_mode, start_value,
       target_value, cadence, start_date, end_date)
     values ($1, 'Ahorrar', 'Bs', $2, $3, $4, $5, $6, $7) returning id`,
    [
      activityId,
      mode,
      start,
      target,
      cadence,
      daysFrom(now, from),
      to === null ? null : daysFrom(now, to),
    ],
  );
  return rows[0].id as string;
}

const log = async (userId: string, goalId: string, value: number, days = 0, id = randomUUID()) =>
  query(userId, "select app.log_progress($1, $2, $3, $4)", [
    id,
    goalId,
    value,
    daysFrom(await today(), days),
  ]);

const progressOf = async (userId: string, goalId: string) => {
  const { rows } = await query(
    userId,
    "select current_value::float as value, percent from app.goal_progress where goal_id = $1",
    [goalId],
  );
  return rows[0];
};

const areaPercent = async (userId: string) =>
  (await query(userId, "select activities, percent from app.plan_progress")).rows[0];

describe("actividades", () => {
  test("la cuarta se rechaza, por la función y por la tabla", async () => {
    const { id } = await createPerson();
    for (const title of ["Una", "Dos", "Tres"]) await addActivity(id, title);
    await expect(addActivity(id, "Cuatro")).rejects.toThrow("activities_full");
    const { rows } = await admin.query("select id from app.area_plans where user_id = $1", [id]);
    for (const position of [3, 4]) {
      await expect(
        admin.query(
          "insert into app.activities (area_plan_id, position, title) values ($1, $2, 'Otra')",
          [rows[0].id, position],
        ),
      ).rejects.toThrow(/activities_(position|one_per_position)/);
    }
    await expect(addActivity(id, "Otra área", "amor")).resolves.toBeTruthy();
  });

  test("cinco envíos simultáneos crean tres, en un solo plan", async () => {
    const { id } = await createPerson();
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) => addActivity(id, `Actividad ${i}`)),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(3);
    const { rows } = await query(
      id,
      "select count(distinct area_plan_id)::int as plans, count(*)::int as total from app.activities",
    );
    expect(rows).toEqual([{ plans: 1, total: 3 }]);
  });

  test("al borrar una se libera su lugar", async () => {
    const { id } = await createPerson();
    const first = await addActivity(id, "Una");
    await addActivity(id, "Dos");
    await query(id, "delete from app.activities where id = $1", [first]);
    await addActivity(id, "Nueva");
    const { rows } = await query(id, "select title from app.activities order by position");
    expect(rows.map((row) => row.title)).toEqual(["Nueva", "Dos"]);
  });

  test("el plan recuerda la rueda que lo originó y sobrevive a su borrado", async () => {
    const { id } = await createPerson();
    const wheel = await createWheel(id);
    await addActivity(id);
    const source = "select source_wheel_id from app.area_plans";
    expect((await query(id, source)).rows).toEqual([{ source_wheel_id: wheel }]);
    await query(id, "delete from app.wheels where id = $1", [wheel]);
    expect((await query(id, source)).rows).toEqual([{ source_wheel_id: null }]);
  });
});

describe("metas", () => {
  test("suma solo el periodo actual", async () => {
    const { id } = await createPerson();
    const goal = await addGoal(id, await addActivity(id), {
      cadence: "daily",
      target: 30,
      from: -5,
    });
    await log(id, goal, 30, -1);
    expect(await progressOf(id, goal)).toEqual({ value: 0, percent: 0 });
    await log(id, goal, 5);
    await log(id, goal, 5.5);
    expect(await progressOf(id, goal)).toEqual({ value: 10.5, percent: 35 });
    await log(id, goal, 100);
    expect(await progressOf(id, goal)).toEqual({ value: 110.5, percent: 100 });
  });

  test("devuelve los últimos periodos, también los vacíos", async () => {
    const { id } = await createPerson();
    const goal = await addGoal(id, await addActivity(id), {
      cadence: "daily",
      target: 10,
      from: -9,
    });
    await log(id, goal, 10, -2);
    await log(id, goal, 4);
    const now = await today();
    const { rows } = await query(
      id,
      "select starts_on::text, value::float, percent from app.goal_periods($1, 4)",
      [goal],
    );
    expect(rows).toEqual([
      { starts_on: daysFrom(now, -3), value: 0, percent: 0 },
      { starts_on: daysFrom(now, -2), value: 10, percent: 100 },
      { starts_on: daysFrom(now, -1), value: 0, percent: 0 },
      { starts_on: now, value: 4, percent: 40 },
    ]);
  });

  test("semanas desde el lunes y meses desde el día 1", async () => {
    const { rows } = await admin.query(`
      select app.period_start('weekly', '2026-12-27', '2026-12-01')::text as sunday,
             app.period_start('weekly', '2026-12-28', '2026-12-01')::text as monday,
             app.period_start('monthly', '2026-12-31', '2026-12-15')::text as month,
             app.period_start('once', '2026-12-31', '2026-12-15')::text as once
    `);
    expect(rows).toEqual([
      { sunday: "2026-12-21", monday: "2026-12-28", month: "2026-12-01", once: "2026-12-15" },
    ]);
  });

  test("los periodos mensuales no se saltan febrero", async () => {
    const { id } = await createPerson();
    const activity = await addActivity(id);
    const { rows: goals } = await admin.query(
      `insert into app.goals (activity_id, title, metric_unit, tracking_mode, target_value,
         cadence, start_date, end_date)
       values ($1, 'Ahorrar', 'Bs', 'sum', 100, 'monthly', '2025-11-30', '2026-03-31')
       returning id`,
      [activity],
    );
    const { rows } = await query(id, "select starts_on::text from app.goal_periods($1, 12)", [
      goals[0].id,
    ]);
    expect(rows.map((row) => row.starts_on)).toEqual([
      "2025-11-01",
      "2025-12-01",
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
    ]);
  });

  test("llegar a un valor usa el último registro, suba o baje", async () => {
    const { id } = await createPerson();
    const goal = await addGoal(id, await addActivity(id), {
      mode: "latest",
      start: 80,
      target: 70,
      from: -10,
    });
    expect(await progressOf(id, goal)).toEqual({ value: 80, percent: 0 });
    await log(id, goal, 75, -1);
    await log(id, goal, 79, -4);
    expect(await progressOf(id, goal)).toEqual({ value: 75, percent: 50 });
    await log(id, goal, 83);
    expect(await progressOf(id, goal)).toEqual({ value: 83, percent: 0 });
  });

  test("al terminar conserva el avance de su último periodo", async () => {
    const { id } = await createPerson();
    const goal = await addGoal(id, await addActivity(id), {
      cadence: "daily",
      target: 10,
      from: -5,
      to: -2,
    });
    await log(id, goal, 5, -2);
    expect(await progressOf(id, goal)).toEqual({ value: 5, percent: 50 });
    await expect(log(id, goal, 5, -1)).rejects.toThrow("progress_dates");
  });

  test("rechaza metas imposibles", async () => {
    const { id } = await createPerson();
    const activity = await addActivity(id);
    const impossible: Goal[] = [
      { target: 0 },
      { target: -5 },
      { start: 5 },
      { mode: "latest" },
      { mode: "latest", start: 70, target: 70 },
      { mode: "latest", start: 80, target: 70, cadence: "weekly" },
      { cadence: "yearly" },
      { to: -1 },
    ];
    for (const goal of impossible) {
      await expect(addGoal(id, activity, goal), JSON.stringify(goal)).rejects.toThrow(
        /check constraint/,
      );
    }
  });
});

describe("avances", () => {
  test("un reintento no lo duplica", async () => {
    const { id } = await createPerson();
    const goal = await addGoal(id, await addActivity(id));
    const entry = randomUUID();
    await log(id, goal, 100, 0, entry);
    await log(id, goal, 100, 0, entry);
    expect(await progressOf(id, goal)).toEqual({ value: 100, percent: 33 });
  });

  test("rechaza fechas futuras, previas al inicio y sumas sin valor", async () => {
    const { id } = await createPerson();
    const goal = await addGoal(id, await addActivity(id), { from: -2 });
    await expect(log(id, goal, 5, 1)).rejects.toThrow("progress_future");
    await expect(log(id, goal, 5, -3)).rejects.toThrow("progress_dates");
    await expect(log(id, goal, 0)).rejects.toThrow("progress_value");
    await expect(log(id, goal, -5)).rejects.toThrow("progress_value");
    await expect(log(id, randomUUID(), 5)).rejects.toThrow("not_found");
  });

  test("el primero pone la actividad en curso, sin reabrir una hecha", async () => {
    const { id } = await createPerson();
    const activity = await addActivity(id);
    const goal = await addGoal(id, activity);
    const status = async () => (await query(id, "select status from app.activities")).rows;
    await log(id, goal, 5);
    expect(await status()).toEqual([{ status: "doing" }]);
    await query(id, "update app.activities set status = 'done' where id = $1", [activity]);
    await log(id, goal, 5);
    expect(await status()).toEqual([{ status: "done" }]);
  });

  test("el del área promedia sus actividades y una hecha vale 100", async () => {
    const { id } = await createPerson();
    const activity = await addActivity(id, "Con metas");
    const goal = await addGoal(id, activity, { target: 100 });
    await addGoal(id, activity, { target: 100 });
    await log(id, goal, 50);
    expect(await areaPercent(id)).toEqual({ activities: 1, percent: 25 });
    const other = await addActivity(id, "Sin metas");
    expect(await areaPercent(id)).toEqual({ activities: 2, percent: 12 });
    await query(id, "update app.activities set status = 'done' where id = $1", [other]);
    expect(await areaPercent(id)).toEqual({ activities: 2, percent: 62 });
  });
});

describe("acceso al plan", () => {
  const TABLES = ["area_plans", "activities", "goals", "progress_logs"];
  const VIEWS = ["goal_progress", "activity_progress", "plan_progress"];

  async function fullPlan() {
    const { id } = await createPerson();
    const activity = await addActivity(id);
    const goal = await addGoal(id, activity);
    await log(id, goal, 5);
    return { id, activity, goal };
  }

  test("nadie más lo lee, lo cambia ni lo borra, tampoco un administrador", async () => {
    const owner = await fullPlan();
    const others = [
      await createPerson(),
      await createPerson({ isAdmin: true }),
      await createPerson({ role: "coach" }),
    ];
    for (const { id } of others) {
      for (const name of [...TABLES, ...VIEWS]) {
        expect((await query(id, `select * from app.${name}`)).rows, name).toEqual([]);
      }
      for (const table of TABLES) {
        expect((await query(id, `delete from app.${table}`)).rowCount, table).toBe(0);
      }
      expect((await query(id, "update app.activities set title = 'x'")).rowCount).toBe(0);
      expect((await query(id, "update app.area_plans set vision = 'x'")).rowCount).toBe(0);
      expect((await query(id, "update app.goals set title = 'x'")).rowCount).toBe(0);
      expect((await query(id, "select * from app.goal_periods($1, 5)", [owner.goal])).rows).toEqual(
        [],
      );
      await expect(log(id, owner.goal, 5)).rejects.toThrow("not_found");
      await expect(addGoal(id, owner.activity)).rejects.toThrow(/row-level security/);
    }
    for (const table of TABLES) {
      expect((await query(owner.id, `select * from app.${table}`)).rows, table).toHaveLength(1);
    }
  });

  test("exige una cuenta activa", async () => {
    for (const status of ["pending", "rejected", "suspended"]) {
      const { id } = await createPerson({ status });
      await expect(addActivity(id)).rejects.toThrow("not_allowed");
      await expect(log(id, randomUUID(), 5)).rejects.toThrow("not_allowed");
    }
    const { id } = await fullPlan();
    await admin.query("update app.profiles set status = 'suspended' where id = $1", [id]);
    for (const table of TABLES) {
      expect((await query(id, `select * from app.${table}`)).rows, table).toEqual([]);
    }
  });

  test("no hay atajos para saltarse las reglas", async () => {
    const { id, activity, goal } = await fullPlan();
    const denied = [
      "insert into app.area_plans (user_id, area_id) values (app.current_user_id(), 'amor')",
      `insert into app.activities (area_plan_id, position, title)
       select area_plan_id, 2, 'x' from app.activities where id = '${activity}'`,
      `insert into app.progress_logs (id, goal_id, value, logged_on)
       values (gen_random_uuid(), '${goal}', 5, '2000-01-01')`,
      "update app.progress_logs set value = 300",
      "update app.activities set position = 2",
      "update app.goals set tracking_mode = 'latest'",
      "update app.area_plans set user_id = gen_random_uuid()",
    ];
    for (const text of denied) {
      await expect(query(id, text), text).rejects.toThrow(/permission denied/);
    }
  });

  test("un plan cerrado queda fijo y deja abrir otro", async () => {
    const { id, activity, goal } = await fullPlan();
    await query(id, "update app.area_plans set archived_at = now() where archived_at is null");
    expect((await query(id, "update app.area_plans set archived_at = null")).rowCount).toBe(0);
    expect((await query(id, "update app.activities set title = 'x'")).rowCount).toBe(0);
    expect((await query(id, "delete from app.progress_logs")).rowCount).toBe(0);
    await expect(log(id, goal, 5)).rejects.toThrow("not_found");
    await expect(addGoal(id, activity)).rejects.toThrow(/row-level security/);

    await addActivity(id, "Del plan nuevo");
    expect((await query(id, "select id from app.area_plans")).rows).toHaveLength(2);
    await query(id, "delete from app.area_plans where archived_at is not null");
    expect((await query(id, "select title from app.activities")).rows).toEqual([
      { title: "Del plan nuevo" },
    ]);
  });
});
