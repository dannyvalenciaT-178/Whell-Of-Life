import { randomUUID } from "node:crypto";
import { describe, expect, test } from "vitest";
import {
  addMembers,
  admin,
  createInvitation,
  createPerson,
  createTeam,
  createWheel,
  query,
  share,
} from "./helpers";

const coachOf = async (members: readonly string[] = []) => {
  const coach = await createPerson({ role: "coach" });
  return { id: coach.id, team: await createTeam(coach.id, members) };
};

const sharedWheel = async (userId: string) => {
  const id = await createWheel(userId);
  await share("wheels", id);
  return id;
};

const createPlan = async (userId: string, area = "salud") =>
  (
    await admin.query<{ id: string }>(
      "insert into app.area_plans (user_id, area_id) values ($1, $2) returning id",
      [userId, area],
    )
  ).rows[0].id;

const visible = async (userId: string, table: string, id: string) =>
  (await query(userId, `select id from app.${table} where id = $1`, [id])).rows.length === 1;

const comment = (authorId: string, target: { wheel?: string; plan?: string }, id = randomUUID()) =>
  query(
    authorId,
    `insert into app.comments (id, author_id, wheel_id, area_id, area_plan_id, body)
     values ($1, $2, $3, $4, $5, 'Buen paso')`,
    [id, authorId, target.wheel ?? null, target.wheel ? "salud" : null, target.plan ?? null],
  );

const RANGE = ["2000-01-01", "2100-01-01"];

const summary = async (userId: string, team: string) =>
  (await query(userId, "select * from app.team_summary($1, $2, $3)", [team, ...RANGE])).rows;

const heatmap = async (
  userId: string,
  team: string,
  { area = null, after = null, limit = 50 }: { area?: string | null; after?: string | null; limit?: number } = {},
) =>
  (
    await query(userId, "select * from app.team_heatmap($1, $2, $3, $4, $5, $6)", [
      team,
      ...RANGE,
      area,
      after,
      limit,
    ])
  ).rows;

const setScore = (wheelId: string, area: string, score: number) =>
  admin.query(
    `insert into app.wheel_scores (wheel_id, area_id, current_score) values ($1, $2, $3)
     on conflict (wheel_id, area_id) do update set current_score = excluded.current_score`,
    [wheelId, area, score],
  );

describe("lo que ve un coach", () => {
  test("solo las ruedas compartidas, y nunca un borrador", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const wheel = await createWheel(person.id);
    const draft = await createWheel(person.id, "draft");
    await share("wheels", draft);
    expect(await visible(coach.id, "wheels", wheel)).toBe(false);
    expect(await visible(coach.id, "wheels", draft)).toBe(false);

    await query(person.id, "update app.wheels set visibility = 'team' where id = $1", [wheel]);
    expect(await visible(coach.id, "wheels", wheel)).toBe(true);
    const scores = "select current_score from app.wheel_scores where wheel_id = $1";
    expect((await query(coach.id, scores, [wheel])).rows).toEqual([{ current_score: 6 }]);
    expect((await query(coach.id, scores, [draft])).rows).toEqual([]);

    await query(person.id, "update app.wheels set visibility = 'private' where id = $1", [wheel]);
    expect(await visible(coach.id, "wheels", wheel)).toBe(false);
    expect((await query(coach.id, scores, [wheel])).rows).toEqual([]);
  });

  test("nadie más ve lo compartido", async () => {
    const [person, mate, administrator] = await Promise.all([
      createPerson(),
      createPerson(),
      createPerson({ isAdmin: true }),
    ]);
    await coachOf([person.id, mate.id]);
    const stranger = await coachOf([mate.id]);
    const wheel = await sharedWheel(person.id);
    const plan = await createPlan(person.id);
    await share("area_plans", plan);
    for (const id of [stranger.id, mate.id, administrator.id, ""]) {
      expect(await visible(id, "wheels", wheel)).toBe(false);
      expect(await visible(id, "area_plans", plan)).toBe(false);
    }
  });

  test("deja de ver al archivar el equipo, perder el rol o quedar suspendido", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const other = await coachOf([person.id]);
    const wheel = await sharedWheel(person.id);
    const profile = (change: string) =>
      admin.query(`update app.profiles set ${change} where id = $1`, [coach.id]);

    await profile("role = 'member'");
    expect(await visible(coach.id, "wheels", wheel)).toBe(false);
    await profile("role = 'coach', status = 'suspended'");
    expect(await visible(coach.id, "wheels", wheel)).toBe(false);
    await profile("status = 'active'");
    expect(await visible(coach.id, "wheels", wheel)).toBe(true);

    await query(coach.id, "select app.set_team_archived($1, true)", [coach.team]);
    expect(await visible(coach.id, "wheels", wheel)).toBe(false);
    expect(await visible(other.id, "wheels", wheel)).toBe(true);
  });

  test("no ve a quien tiene la cuenta suspendida", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const wheel = await sharedWheel(person.id);
    await admin.query("update app.profiles set status = 'suspended' where id = $1", [person.id]);
    expect(await visible(coach.id, "wheels", wheel)).toBe(false);
    expect(await heatmap(coach.id, coach.team)).toEqual([]);
  });

  test("lee el plan compartido con sus metas, pero no lo cambia", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const activity = (
      await query(person.id, "select app.add_activity('salud', 'Caminar', null) as id")
    ).rows[0].id as string;
    const goal = (
      await query(
        person.id,
        `insert into app.goals (activity_id, title, metric_unit, tracking_mode, target_value,
           cadence, start_date)
         values ($1, 'Pasos', 'km', 'sum', 10, 'once', app.today()) returning id`,
        [activity],
      )
    ).rows[0].id as string;
    await query(person.id, "select app.log_progress($1, $2, 5, app.today())", [randomUUID(), goal]);
    const plan = (await query(person.id, "select id from app.area_plans")).rows[0].id as string;
    const progress = "select percent from app.goal_progress where goal_id = $1";
    expect(await visible(coach.id, "activities", activity)).toBe(false);
    expect((await query(coach.id, progress, [goal])).rows).toEqual([]);

    await query(person.id, "update app.area_plans set visibility = 'team'");
    expect(await visible(coach.id, "activities", activity)).toBe(true);
    expect((await query(coach.id, progress, [goal])).rows).toEqual([{ percent: 50 }]);

    for (const [text, id] of [
      ["update app.area_plans set vision = 'x' where id = $1", plan],
      ["update app.area_plans set visibility = 'private' where id = $1", plan],
      ["delete from app.area_plans where id = $1", plan],
      ["update app.activities set status = 'done' where id = $1", activity],
      ["delete from app.goals where id = $1", goal],
      ["delete from app.progress_logs where goal_id = $1", goal],
    ]) {
      expect((await query(coach.id, text, [id])).rowCount, text).toBe(0);
    }
    await expect(
      query(coach.id, "select app.log_progress($1, $2, 5, app.today())", [randomUUID(), goal]),
    ).rejects.toThrow("not_found");
  });

  test("no cambia ni borra ruedas ajenas", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const wheel = await sharedWheel(person.id);
    const update = "update app.wheels set title = 'x' where id = $1";
    expect((await query(coach.id, update, [wheel])).rowCount).toBe(0);
    expect((await query(coach.id, "delete from app.wheels where id = $1", [wheel])).rowCount).toBe(0);
  });
});

describe("equipos", () => {
  test("solo un coach activo los crea", async () => {
    const people = await Promise.all([
      createPerson(),
      createPerson({ isAdmin: true }),
      createPerson({ role: "coach", status: "suspended" }),
      createPerson({ role: "coach", status: "pending" }),
    ]);
    for (const { id } of people) {
      await expect(createTeam(id)).rejects.toThrow("not_allowed");
    }
  });

  test("las tablas no se leen ni se escriben directamente", async () => {
    const coach = await coachOf();
    for (const text of [
      "select * from app.teams",
      "select * from app.team_members",
      `insert into app.team_members (team_id, user_id) values ('${coach.team}', '${coach.id}')`,
      "update app.teams set name = 'x'",
      "select app.unshare_without_team(array[]::uuid[])",
      `select app.team_coaches('${coach.team}')`,
    ]) {
      await expect(query(coach.id, text), text).rejects.toThrow(/permission denied/);
    }
  });

  test("un coach ajeno no edita, archiva, expulsa ni lista", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const stranger = await coachOf();
    const attempts: [string, unknown[]][] = [
      ["select app.update_team($1, 'x', null)", [coach.team]],
      ["select app.set_team_archived($1, true)", [coach.team]],
      ["select app.leave_team($1, $2)", [coach.team, person.id]],
    ];
    for (const [text, values] of attempts) {
      await expect(query(stranger.id, text, values), text).rejects.toThrow("not_found");
    }
    await sharedWheel(person.id);
    for (const id of [stranger.id, person.id]) {
      expect((await query(id, "select * from app.team_people($1)", [coach.team])).rows).toEqual([]);
      expect(await summary(id, coach.team)).toEqual([]);
      expect(await heatmap(id, coach.team)).toEqual([]);
    }
  });

  test("cada persona ve sus equipos y quién los guía", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const teams = async (id: string) =>
      (await query(id, "select id, role, people, archived, coaches from app.my_teams()")).rows;
    const coaches = [{ name: "Ana", paternalSurname: "Rojas", maternalSurname: null }];
    expect(await teams(person.id)).toEqual([
      { id: coach.team, role: "member", people: null, archived: false, coaches },
    ]);
    expect(await teams(coach.id)).toEqual([
      { id: coach.team, role: "coach", people: 1, archived: false, coaches },
    ]);
    await query(coach.id, "select app.set_team_archived($1, true)", [coach.team]);
    expect(await teams(person.id)).toEqual([]);
    expect(await teams(coach.id)).toMatchObject([{ archived: true }]);
    await query(coach.id, "select app.set_team_archived($1, false)", [coach.team]);
    expect(await teams(person.id)).toHaveLength(1);
  });

  test("al quedarse sin equipos, todo vuelve a ser privado", async () => {
    const person = await createPerson();
    const [first, second] = [await coachOf([person.id]), await coachOf([person.id])];
    const wheel = await sharedWheel(person.id);
    const plan = await createPlan(person.id);
    await share("area_plans", plan);

    await query(person.id, "select app.leave_team($1, $2)", [first.team, person.id]);
    expect(await visible(first.id, "wheels", wheel)).toBe(false);
    expect(await visible(second.id, "wheels", wheel)).toBe(true);

    await query(second.id, "select app.leave_team($1, $2)", [second.team, person.id]);
    await addMembers(second.team, [person.id]);
    expect(await visible(second.id, "wheels", wheel)).toBe(false);
    expect(await visible(second.id, "area_plans", plan)).toBe(false);
  });

  test("archivar también devuelve a privado, y reactivar no lo deshace", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const wheel = await sharedWheel(person.id);
    await query(coach.id, "select app.set_team_archived($1, true)", [coach.team]);
    await query(coach.id, "select app.set_team_archived($1, false)", [coach.team]);
    expect(await visible(coach.id, "wheels", wheel)).toBe(false);
  });

  test("el coach no puede abandonar su equipo, y borrar una cuenta no rompe nada", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    await expect(
      query(coach.id, "select app.leave_team($1, $2)", [coach.team, coach.id]),
    ).rejects.toThrow("not_found");
    const wheel = await sharedWheel(person.id);
    await comment(coach.id, { wheel });
    await admin.query("delete from identity.users where id = $1", [person.id]);
    expect(await heatmap(coach.id, coach.team)).toEqual([]);
    await admin.query("delete from identity.users where id = $1", [coach.id]);
  });
});

describe("enlaces de equipo", () => {
  const redeem = async (id: string, hash: string) =>
    (await query(id, "select app.redeem_invitation($1) as result", [hash])).rows[0].result;
  const teamsOf = async (id: string) =>
    (await admin.query("select team_id from app.team_members where user_id = $1", [id])).rows.map(
      (row) => row.team_id,
    );

  test("activa a quien estaba pendiente y lo une solo a ese equipo", async () => {
    const coach = await coachOf();
    await createTeam(coach.id);
    const hash = await createInvitation({ teamId: coach.team, maxUses: 2 });
    const fresh = await createPerson({ status: "pending" });
    const known = await createPerson();
    expect(await redeem(fresh.id, hash)).toBe("joined");
    expect(await redeem(known.id, hash)).toBe("joined");
    expect(await teamsOf(fresh.id)).toEqual([coach.team]);
    const { rows } = await query(fresh.id, "select status, role from app.profiles");
    expect(rows).toEqual([{ status: "active", role: "member" }]);
  });

  test("repetirlo no gasta usos ni cambia el papel del coach", async () => {
    const coach = await coachOf();
    const hash = await createInvitation({ teamId: coach.team });
    const person = await createPerson();
    expect(await redeem(coach.id, hash)).toBe("already_member");
    expect(await redeem(person.id, hash)).toBe("joined");
    expect(await redeem(person.id, hash)).toBe("already_member");
    const { rows } = await admin.query(
      "select used_count from app.invitations where token_hash = $1",
      [hash],
    );
    expect(rows).toEqual([{ used_count: 1 }]);
  });

  test.each([
    ["caducado", { expired: true }, "expired"],
    ["anulado", { revoked: true }, "revoked"],
    ["agotado", { usedCount: 1 }, "used_up"],
  ])("rechaza uno %s, también con la cuenta activa", async (_, options, state) => {
    const coach = await coachOf();
    const hash = await createInvitation({ teamId: coach.team, ...options });
    const person = await createPerson();
    await expect(redeem(person.id, hash)).rejects.toThrow(`invitation_${state}`);
    expect(await teamsOf(person.id)).toEqual([]);
  });

  test("deja de servir si el equipo se archiva o su coach ya no lo es", async () => {
    const coach = await coachOf();
    const hash = await createInvitation({ teamId: coach.team });
    const person = await createPerson({ status: "pending" });
    const state = async () =>
      (await query("", "select app.invitation_state($1) as state", [hash])).rows[0].state;
    const team = async () =>
      (await query("", "select name, joined from app.invitation_team($1)", [hash])).rows;
    expect(await state()).toBe("valid");
    expect(await team()).toEqual([{ name: "Equipo", joined: false }]);

    await admin.query("update app.profiles set role = 'member' where id = $1", [coach.id]);
    expect(await state()).toBe("revoked");
    expect(await team()).toEqual([]);
    await expect(redeem(person.id, hash)).rejects.toThrow("invitation_revoked");

    await admin.query("update app.profiles set role = 'coach' where id = $1", [coach.id]);
    await query(coach.id, "select app.set_team_archived($1, true)", [coach.team]);
    await expect(redeem(person.id, hash)).rejects.toThrow("invitation_revoked");
  });

  test("los crea, ve y anula solo el coach de ese equipo", async () => {
    const coach = await coachOf();
    const stranger = await coachOf();
    const administrator = await createPerson({ isAdmin: true });
    const member = await createPerson();
    await addMembers(coach.team, [member.id]);
    const insert = `insert into app.invitations (created_by, team_id, token_hash, expires_at)
      values ($1, $2, $3, now() + interval '1 day')`;
    const hash = () => randomUUID().replaceAll("-", "").repeat(2);
    for (const { id } of [stranger, administrator, member]) {
      await expect(query(id, insert, [id, coach.team, hash()])).rejects.toThrow(/row-level/);
    }
    await query(coach.id, insert, [coach.id, coach.team, hash()]);
    const list = "select id from app.invitations where team_id = $1";
    const revoke = "update app.invitations set revoked_at = now() where team_id = $1";
    for (const { id } of [stranger, administrator, member]) {
      expect((await query(id, list, [coach.team])).rows).toEqual([]);
      expect((await query(id, revoke, [coach.team])).rowCount).toBe(0);
    }
    expect((await query(coach.id, list, [coach.team])).rows).toHaveLength(1);
    expect((await query(coach.id, revoke, [coach.team])).rowCount).toBe(1);
  });
});

describe("comentarios", () => {
  const read = async (userId: string) =>
    (
      await query(
        userId,
        `select c.body, a.first_names from app.comments c
         cross join lateral app.comment_author(c.id) a`,
      )
    ).rows;

  test("los escribe el coach sobre lo compartido y los lee la persona", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const other = await coachOf([person.id]);
    const wheel = await sharedWheel(person.id);
    const plan = await createPlan(person.id);
    await share("area_plans", plan);
    await comment(coach.id, { wheel });
    await comment(coach.id, { plan });
    const both = [
      { body: "Buen paso", first_names: "Ana" },
      { body: "Buen paso", first_names: "Ana" },
    ];
    expect(await read(coach.id)).toEqual(both);
    expect(await read(person.id)).toEqual(both);
    expect(await read(other.id)).toEqual([]);

    await query(person.id, "update app.wheels set visibility = 'private'");
    expect(await read(coach.id)).toHaveLength(1);
    expect(await read(person.id)).toHaveLength(2);
  });

  test("no se comenta lo privado, lo ajeno, lo cerrado ni en nombre de otro", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const stranger = await coachOf();
    const hidden = await createWheel(person.id);
    const wheel = await sharedWheel(person.id);
    const closed = await createPlan(person.id);
    await share("area_plans", closed);
    await admin.query("update app.area_plans set archived_at = now() where id = $1", [closed]);

    await expect(comment(coach.id, { wheel: hidden })).rejects.toThrow(/row-level/);
    await expect(comment(coach.id, { plan: closed })).rejects.toThrow(/row-level/);
    await expect(comment(stranger.id, { wheel })).rejects.toThrow(/row-level/);
    await expect(comment(person.id, { wheel })).rejects.toThrow(/row-level/);
    await expect(
      query(
        coach.id,
        `insert into app.comments (id, author_id, wheel_id, area_id, body)
         values (gen_random_uuid(), $1, $2, 'salud', 'x')`,
        [stranger.id, wheel],
      ),
    ).rejects.toThrow(/row-level/);
  });

  test("solo los borra su autor y nadie los edita", async () => {
    const person = await createPerson();
    const coach = await coachOf([person.id]);
    const wheel = await sharedWheel(person.id);
    const id = randomUUID();
    await comment(coach.id, { wheel }, id);
    const remove = "delete from app.comments where id = $1";
    expect((await query(person.id, remove, [id])).rowCount).toBe(0);
    await expect(
      query(coach.id, "update app.comments set body = 'x' where id = $1", [id]),
    ).rejects.toThrow(/permission denied/);
    expect((await query(coach.id, remove, [id])).rowCount).toBe(1);
  });
});

describe("panel del equipo", () => {
  test("promedia la última rueda compartida de cada persona", async () => {
    const [first, second, silent] = await Promise.all([
      createPerson(),
      createPerson(),
      createPerson(),
    ]);
    const coach = await coachOf([first.id, second.id, silent.id]);
    const { rows: old } = await admin.query<{ id: string }>(
      `insert into app.wheels (user_id, status, visibility, taken_at)
       values ($1, 'saved', 'team', now() - interval '90 days') returning id`,
      [first.id],
    );
    await setScore(old[0].id, "salud", 1);
    await setScore(await sharedWheel(first.id), "salud", 4);
    await setScore(await sharedWheel(second.id), "salud", 9);
    await setScore(await createWheel(silent.id), "salud", 0);

    expect(await summary(coach.id, coach.team)).toEqual([
      { area_id: "salud", average: "6.5", lowest: 4, highest: 9, people: 2 },
    ]);
    const { rows } = await query(
      coach.id,
      `select month, average, people from app.team_trend(
         $1, (now() - interval '100 days')::date, app.today()) order by month`,
      [coach.team],
    );
    expect(rows[0]).toMatchObject({ average: "1.0", people: 1 });
    expect(rows.at(-1)).toMatchObject({ average: "6.5", people: 2 });

    const past = await query(
      coach.id,
      `select average from app.team_summary(
         $1, (now() - interval '100 days')::date, (now() - interval '60 days')::date)`,
      [coach.team],
    );
    expect(past.rows).toEqual([{ average: "1.0" }]);
  });

  test("el mapa pagina sin repetir y ordena por nombre o por puntaje", async () => {
    const people = await Promise.all(Array.from({ length: 5 }, () => createPerson()));
    const names = ["Zoe", "Álvaro", "ñusta", "Ana", "Mario"];
    for (const [index, { id }] of people.entries()) {
      await admin.query("update identity.users set first_names = $2 where id = $1", [
        id,
        names[index],
      ]);
      if (index < 4) await setScore(await sharedWheel(id), "salud", [7, 3, 10, 3][index]);
    }
    const coach = await coachOf(people.map(({ id }) => id));
    const pages = async (area: string | null) => {
      const seen: string[] = [];
      let after: string | null = null;
      for (;;) {
        const rows = await heatmap(coach.id, coach.team, { area, after, limit: 2 });
        if (rows.length === 0) return seen;
        seen.push(...rows.map((row) => row.first_names));
        after = rows.at(-1).user_id;
      }
    };
    expect(await pages(null)).toEqual(["Álvaro", "Ana", "Mario", "ñusta", "Zoe"]);
    expect(await pages("salud")).toEqual(["Álvaro", "Ana", "Zoe", "ñusta", "Mario"]);
    const last = (await heatmap(coach.id, coach.team, { area: "salud" })).at(-1);
    expect(last).toMatchObject({ first_names: "Mario", taken_at: null, scores: {} });
  });

  test("avisa de actividades atrasadas y de quien no comparte hace tiempo", async () => {
    const [late, quiet, fresh] = await Promise.all([
      createPerson(),
      createPerson(),
      createPerson(),
    ]);
    const coach = await coachOf([late.id, quiet.id, fresh.id]);
    await admin.query(
      `update app.team_members set joined_at = now() - interval '60 days'
       where team_id = $1 and user_id = any ($2)`,
      [coach.team, [late.id, quiet.id]],
    );
    await sharedWheel(late.id);
    await createWheel(quiet.id);
    await query(late.id, "select app.add_activity('salud', 'Caminar', app.today() - 1)");
    await query(late.id, "select app.add_activity('amor', 'Salir', app.today() - 1)");
    await query(late.id, "update app.area_plans set visibility = 'team' where area_id = 'salud'");
    const { rows } = await query(
      coach.id,
      "select user_id, is_stale, overdue, total from app.team_alerts($1, 30, 10)",
      [coach.team],
    );
    expect(rows).toEqual([
      { user_id: late.id, is_stale: false, overdue: 1, total: 2 },
      { user_id: quiet.id, is_stale: true, overdue: 0, total: 2 },
    ]);
  });

  test("con 500 integrantes responde en menos de un segundo", { timeout: 60_000 }, async () => {
    const coach = await coachOf();
    await admin.query(
      `with people as (
         insert into identity.users (first_names, paternal_surname, email, email_verified)
         select 'Persona ' || n, 'Prueba', gen_random_uuid() || '@ejemplo.test', true
         from generate_series(1, 500) n returning id
       )
       select count(*) from people`,
    );
    const { rows: people } = await admin.query<{ id: string }>(
      "select id from identity.users where paternal_surname = 'Prueba'",
    );
    const ids = people.map(({ id }) => id);
    await admin.query("update app.profiles set status = 'active' where id = any ($1)", [ids]);
    await addMembers(coach.team, ids);
    await admin.query(
      `with wheels as (
         insert into app.wheels (user_id, status, visibility, taken_at)
         select person, 'saved', 'team', now() - make_interval(days => n * 30)
         from unnest($1::uuid[]) person, generate_series(0, 11) n returning id
       )
       insert into app.wheel_scores (wheel_id, area_id, current_score)
       select w.id, a.id, floor(random() * 11) from wheels w, app.areas a`,
      [ids],
    );
    await admin.query("analyze app.wheels, app.wheel_scores, app.team_members, app.profiles");

    const started = performance.now();
    const areas = await summary(coach.id, coach.team);
    const rows = await heatmap(coach.id, coach.team, { limit: 51 });
    await query(
      coach.id,
      "select * from app.team_trend($1, (now() - interval '1 year')::date, app.today())",
      [coach.team],
    );
    await query(coach.id, "select * from app.team_alerts($1, 30, 10)", [coach.team]);
    const elapsed = performance.now() - started;
    expect(areas).toHaveLength(10);
    expect(areas[0].people).toBe(500);
    expect(rows).toHaveLength(51);
    expect(elapsed).toBeLessThan(1000);
  });
});
