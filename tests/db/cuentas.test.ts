import { describe, expect, test } from "vitest";
import { admin, as, createInvitation, createPerson, query } from "./helpers";

const statusOf = async (id: string) =>
  (await admin.query("select status from app.profiles where id = $1", [id])).rows[0].status;

describe("alta de cuentas", () => {
  test("nace pendiente, sin permisos", async () => {
    const { rows } = await admin.query(
      `insert into identity.users (first_names, maternal_surname, email)
       values ('Luis', 'Quispe', 'nace@ejemplo.test') returning id`,
    );
    const profile = await query(rows[0].id, "select status, role, is_admin from app.profiles");
    expect(profile.rows).toEqual([{ status: "pending", role: "member", is_admin: false }]);
  });

  test.each([
    ["sin nombres", "  ", "Rojas", null],
    ["sin ningún apellido", "Ana", null, "  "],
  ])("rechaza %s", async (_, firstNames, paternal, maternal) => {
    await expect(
      admin.query(
        `insert into identity.users (first_names, paternal_surname, maternal_surname, email)
         values ($1, $2, $3, 'invalida@ejemplo.test')`,
        [firstNames, paternal, maternal],
      ),
    ).rejects.toThrow(/users_/);
  });
});

describe("perfil", () => {
  test("cada persona ve solo el suyo, incluso el administrador", async () => {
    const owner = await createPerson({ isAdmin: true });
    await createPerson();
    const { rows } = await query(owner.id, "select id from app.profiles");
    expect(rows).toEqual([{ id: owner.id }]);
  });

  test("nadie se asciende ni se activa", async () => {
    const person = await createPerson({ status: "pending" });
    for (const change of ["status = 'active'", "is_admin = true", "role = 'coach'"]) {
      await expect(query(person.id, `update app.profiles set ${change}`)).rejects.toThrow(
        /permission denied/,
      );
    }
  });

  test("no alcanza los correos ni las contraseñas", async () => {
    const person = await createPerson();
    for (const table of ["users", "accounts", "sessions"]) {
      await expect(query(person.id, `select * from identity.${table}`)).rejects.toThrow(
        /permission denied/,
      );
    }
  });
});

describe("administración", () => {
  test("solo un administrador activo lista y cambia cuentas", async () => {
    const pending = await createPerson({ status: "pending" });
    const people = [
      await createPerson(),
      await createPerson({ role: "coach" }),
      await createPerson({ isAdmin: true, status: "suspended" }),
    ];
    for (const { id } of people) {
      await expect(query(id, "select * from app.list_accounts('pending')")).rejects.toThrow(
        "not_allowed",
      );
      await expect(
        query(id, "select * from app.set_account_status($1, 'active')", [pending.id]),
      ).rejects.toThrow("not_allowed");
      await expect(
        query(id, "select app.set_account_role($1, 'coach')", [id]),
      ).rejects.toThrow("not_allowed");
    }
    expect(await statusOf(pending.id)).toBe("pending");
  });

  test("aprueba y deja registro de quién lo hizo", async () => {
    const owner = await createPerson({ isAdmin: true });
    const pending = await createPerson({ status: "pending" });
    const { rows } = await query(
      owner.id,
      "select * from app.set_account_status($1, 'active')",
      [pending.id],
    );
    expect(rows).toEqual([
      { email: pending.email, first_names: "Ana", previous_status: "pending" },
    ]);
    const { rows: saved } = await admin.query(
      "select status, approved_by, approved_at is not null as dated from app.profiles where id = $1",
      [pending.id],
    );
    expect(saved).toEqual([{ status: "active", approved_by: owner.id, dated: true }]);
  });

  test("no cambia su propia cuenta ni repite un cambio", async () => {
    const owner = await createPerson({ isAdmin: true });
    const active = await createPerson();
    const change = "select * from app.set_account_status($1, $2)";
    await expect(query(owner.id, change, [owner.id, "suspended"])).rejects.toThrow("own_account");
    await expect(query(owner.id, change, [active.id, "rejected"])).rejects.toThrow(
      "status_changed",
    );
  });

  test("las solicitudes sin correo confirmado no aparecen, y la lista se pagina", async () => {
    const owner = await createPerson({ isAdmin: true });
    const hidden = await createPerson({ status: "rejected", verified: false });
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) ids.unshift((await createPerson({ status: "rejected" })).id);

    const list = "select id, created_at from app.list_accounts('rejected', $1, $2, 2)";
    const seen: string[] = [];
    let last: { id: string | null; created_at: Date | null } = { id: null, created_at: null };
    for (;;) {
      const { rows } = await query(owner.id, list, [last.created_at, last.id]);
      seen.push(...rows.map((row) => row.id));
      if (rows.length < 2) break;
      last = rows[1];
    }
    expect(seen.filter((id) => ids.includes(id))).toEqual(ids);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).not.toContain(hidden.id);
  });
});

describe("invitaciones", () => {
  const redeem = (id: string, hash: string) =>
    query(id, "select app.redeem_invitation($1) as result", [hash]);

  test("activa la cuenta una sola vez", async () => {
    const hash = await createInvitation();
    const first = await createPerson({ status: "pending" });
    const second = await createPerson({ status: "pending" });
    expect((await redeem(first.id, hash)).rows[0].result).toBe("activated");
    expect((await redeem(first.id, hash)).rows[0].result).toBe("already_active");
    await expect(redeem(second.id, hash)).rejects.toThrow("invitation_used_up");
    expect(await statusOf(second.id)).toBe("pending");
  });

  test("dos personas a la vez no gastan el mismo uso", async () => {
    const hash = await createInvitation();
    const people = await Promise.all([
      createPerson({ status: "pending" }),
      createPerson({ status: "pending" }),
    ]);
    const results = await Promise.allSettled(people.map(({ id }) => redeem(id, hash)));
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  test.each([
    ["caducada", { expired: true }, "expired"],
    ["revocada", { revoked: true }, "revoked"],
    ["agotada", { usedCount: 1 }, "used_up"],
  ])("rechaza una %s", async (_, options, state) => {
    const hash = await createInvitation(options);
    const person = await createPerson({ status: "pending" });
    const seen = await query("", "select app.invitation_state($1) as state", [hash]);
    expect(seen.rows[0].state).toBe(state);
    await expect(redeem(person.id, hash)).rejects.toThrow(`invitation_${state}`);
    expect(await statusOf(person.id)).toBe("pending");
  });

  test("restringida a un correo, solo sirve a esa persona", async () => {
    const guest = await createPerson({ status: "pending" });
    const other = await createPerson({ status: "pending" });
    const hash = await createInvitation({ email: guest.email, maxUses: 2 });
    await expect(redeem(other.id, hash)).rejects.toThrow("invitation_other_email");
    expect((await redeem(guest.id, hash)).rows[0].result).toBe("activated");
  });

  test("no reactiva cuentas rechazadas o suspendidas ni correos sin confirmar", async () => {
    const hash = await createInvitation({ maxUses: 5 });
    for (const status of ["rejected", "suspended"]) {
      const { id } = await createPerson({ status });
      await expect(redeem(id, hash)).rejects.toThrow("account_blocked");
    }
    const unverified = await createPerson({ status: "pending", verified: false });
    await expect(redeem(unverified.id, hash)).rejects.toThrow("not_allowed");
    await expect(redeem("", hash)).rejects.toThrow("not_allowed");
  });

  test("solo el administrador las crea, las ve y las revoca", async () => {
    const owner = await createPerson({ isAdmin: true });
    const coach = await createPerson({ role: "coach" });
    const hash = "a".repeat(64);
    const insert = `insert into app.invitations (created_by, token_hash, expires_at)
                    values ($1, $2, now() + interval '1 day')`;
    await expect(query(coach.id, insert, [coach.id, hash])).rejects.toThrow(/row-level security/);
    await expect(query(owner.id, insert, [coach.id, hash])).rejects.toThrow(/row-level security/);
    await query(owner.id, insert, [owner.id, hash]);

    expect((await query(coach.id, "select id from app.invitations")).rows).toEqual([]);
    await expect(query(owner.id, "select token_hash from app.invitations")).rejects.toThrow(
      /permission denied/,
    );
    await as(owner.id, async (client) => {
      const { rowCount } = await client.query(
        "update app.invitations set revoked_at = now() where created_by = $1",
        [owner.id],
      );
      expect(rowCount).toBe(1);
    });
    await expect(
      query(owner.id, "update app.invitations set used_count = 0"),
    ).rejects.toThrow(/permission denied/);
  });
});
