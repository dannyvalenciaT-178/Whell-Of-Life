import { describe, expect, test } from "vitest";
import {
  addMembers,
  admin,
  createPerson,
  createTeam,
  createWheel,
  query,
  share,
} from "./helpers";

const removeUser = (id: string) => admin.query("delete from identity.users where id = $1", [id]);

async function visibility(wheelId: string) {
  const { rows } = await admin.query("select visibility from app.wheels where id = $1", [wheelId]);
  return rows[0]?.visibility;
}

async function exportOf(userId: string) {
  const { rows } = await query(userId, "select app.export_my_data() as data");
  return rows[0].data;
}

describe("eliminar una cuenta", () => {
  test("borra todo lo de la persona", async () => {
    const person = await createPerson();
    const wheel = await createWheel(person.id);
    await query(person.id, "select app.add_activity('salud', 'Caminar', null)");
    await removeUser(person.id);
    const { rows } = await admin.query(
      `select (select count(*)::int from app.profiles where id = $1) as profiles,
              (select count(*)::int from app.wheels where user_id = $1) as wheels,
              (select count(*)::int from app.wheel_scores where wheel_id = $2) as scores,
              (select count(*)::int from app.area_plans where user_id = $1) as plans`,
      [person.id, wheel],
    );
    expect(rows[0]).toEqual({ profiles: 0, wheels: 0, scores: 0, plans: 0 });
  });

  test("al irse su único coach, el equipo se archiva y lo compartido vuelve a ser privado", async () => {
    const [coach, member] = [await createPerson({ role: "coach" }), await createPerson()];
    const team = await createTeam(coach.id, [member.id]);
    const wheel = await createWheel(member.id);
    await share("wheels", wheel);
    await removeUser(coach.id);
    const { rows } = await admin.query("select archived_at from app.teams where id = $1", [team]);
    expect(rows[0].archived_at).not.toBeNull();
    expect(await visibility(wheel)).toBe("private");
  });

  test("con otro coach, el equipo sigue igual", async () => {
    const [coach, other] = [
      await createPerson({ role: "coach" }),
      await createPerson({ role: "coach" }),
    ];
    const member = await createPerson();
    const team = await createTeam(coach.id, [member.id]);
    await addMembers(team, [other.id]);
    await admin.query(
      "update app.team_members set role = 'coach' where team_id = $1 and user_id = $2",
      [team, other.id],
    );
    const wheel = await createWheel(member.id);
    await share("wheels", wheel);
    await removeUser(coach.id);
    const { rows } = await admin.query("select archived_at from app.teams where id = $1", [team]);
    expect(rows[0].archived_at).toBeNull();
    expect(await visibility(wheel)).toBe("team");
  });

  test("reconoce a la única persona que administra", async () => {
    const [owner, member] = [await createPerson({ isAdmin: true }), await createPerson()];
    const client = await admin.connect();
    const isLast = async (id: string) => {
      await client.query("select set_config('app.user_id', $1, true)", [id]);
      return (await client.query("select app.is_last_admin() as last")).rows[0].last;
    };
    try {
      await client.query("begin");
      await client.query("update app.profiles set is_admin = false where id <> $1 and is_admin", [
        owner.id,
      ]);
      expect(await isLast(owner.id)).toBe(true);
      expect(await isLast(member.id)).toBe(false);
      await client.query("update app.profiles set is_admin = true where id = $1", [member.id]);
      expect(await isLast(owner.id)).toBe(false);
    } finally {
      await client.query("rollback");
      client.release();
    }
  });
});

describe("descargar los datos", () => {
  test("incluye lo propio y nada de otras personas, tampoco para un coach", async () => {
    const [coach, member] = [await createPerson({ role: "coach" }), await createPerson()];
    await createTeam(coach.id, [member.id]);
    const wheel = await createWheel(member.id);
    await share("wheels", wheel);
    await query(member.id, "select app.add_activity('salud', 'Caminar', null)");
    await query(
      coach.id,
      `insert into app.comments (id, author_id, wheel_id, area_id, body)
       values (gen_random_uuid(), $1, $2, 'salud', 'Buen comienzo')`,
      [coach.id, wheel],
    );

    const mine = await exportOf(member.id);
    expect(mine.cuenta.correo).toBe(member.email);
    expect(mine.ruedas).toHaveLength(1);
    expect(mine.ruedas[0]).toMatchObject({ compartida: true, estado: "guardada" });
    expect(mine.ruedas[0].puntajes[0]).toMatchObject({ area: "Salud", actual: 6 });
    expect(mine.ruedas[0].comentarios[0].texto).toBe("Buen comienzo");
    expect(mine.planes[0].actividades[0].titulo).toBe("Caminar");
    expect(mine.equipos).toHaveLength(1);

    const theirs = await exportOf(coach.id);
    expect(theirs.ruedas).toEqual([]);
    expect(theirs.planes).toEqual([]);
    expect(theirs.comentariosEscritos).toHaveLength(1);
    expect(JSON.stringify(theirs)).not.toContain(member.email);
  });

  test("también puede hacerlo una cuenta suspendida, y nadie sin identificarse", async () => {
    const person = await createPerson({ status: "suspended" });
    await createWheel(person.id);
    expect((await exportOf(person.id)).ruedas).toHaveLength(1);
    expect(await exportOf("")).toBeNull();
  });
});
