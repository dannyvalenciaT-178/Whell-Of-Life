import { createHash, randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { afterAll, inject } from "vitest";

export const admin = new Pool({ connectionString: inject("adminUrl"), max: 3 });
export const server = new Pool({ connectionString: inject("serverUrl"), max: 3 });

afterAll(async () => {
  await Promise.all([admin.end(), server.end()]);
});

type Person = { status?: string; role?: string; isAdmin?: boolean; verified?: boolean };

export async function createPerson(options: Person = {}) {
  const { status = "active", role = "member", isAdmin = false, verified = true } = options;
  const email = `${randomUUID()}@ejemplo.test`;
  const { rows } = await admin.query<{ id: string }>(
    `insert into identity.users (first_names, paternal_surname, email, email_verified)
     values ('Ana', 'Rojas', $1, $2) returning id`,
    [email, verified],
  );
  const { id } = rows[0];
  await admin.query("update app.profiles set status = $2, role = $3, is_admin = $4 where id = $1", [
    id,
    status,
    role,
    isAdmin,
  ]);
  return { id, email };
}

export async function as<T>(userId: string, run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await server.connect();
  try {
    await client.query("begin");
    await client.query(
      "select set_config('app.user_id', $1, true), set_config('role', 'wol_member', true)",
      [userId],
    );
    const result = await run(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export function query(userId: string, text: string, values: unknown[] = []) {
  return as(userId, (client) => client.query(text, values));
}

export async function createWheel(userId: string, status: "draft" | "saved" = "saved") {
  const { rows } = await admin.query<{ id: string }>(
    `insert into app.wheels (user_id, status, taken_at)
     values ($1, $2, case when $2 = 'saved' then now() end) returning id`,
    [userId, status],
  );
  await admin.query(
    "insert into app.wheel_scores (wheel_id, area_id, current_score) values ($1, 'salud', 6)",
    [rows[0].id],
  );
  return rows[0].id;
}

export async function createTeam(coachId: string, members: readonly string[] = []) {
  const { rows } = await query(coachId, "select app.create_team('Equipo', null) as id");
  const id = rows[0].id as string;
  await addMembers(id, members);
  return id;
}

export async function addMembers(teamId: string, members: readonly string[]) {
  await admin.query(
    "insert into app.team_members (team_id, user_id) select $1, unnest($2::uuid[])",
    [teamId, members],
  );
}

export async function share(table: "wheels" | "area_plans", id: string) {
  await admin.query(`update app.${table} set visibility = 'team' where id = $1`, [id]);
}

type Invitation = {
  teamId?: string;
  email?: string;
  maxUses?: number;
  usedCount?: number;
  expired?: boolean;
  revoked?: boolean;
};

export async function createInvitation(options: Invitation = {}) {
  const hash = createHash("sha256").update(randomUUID()).digest("hex");
  await admin.query(
    `insert into app.invitations (token_hash, email, max_uses, used_count, expires_at, revoked_at, team_id)
     values ($1, $2, $3, $4, now() + $5::interval, case when $6 then now() end, $7)`,
    [
      hash,
      options.email ?? null,
      options.maxUses ?? 1,
      options.usedCount ?? 0,
      options.expired ? "-1 minute" : "1 day",
      options.revoked ?? false,
      options.teamId ?? null,
    ],
  );
  return hash;
}
