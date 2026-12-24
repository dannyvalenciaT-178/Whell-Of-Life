import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { Client } from "pg";

export const DEMO_PASSWORD = "demo rueda 2026";

const AREAS = [
  "crecimiento",
  "negocios-estudios",
  "familia",
  "salud",
  "amigos",
  "recreacion",
  "amor",
  "contribucion",
  "finanzas",
  "espiritual",
] as const;

type AreaId = (typeof AREAS)[number];

type DemoGoal = {
  title: string;
  unit: string;
  target: number;
  cadence: "daily" | "weekly" | "monthly" | "once";
  start?: number;
  from: number;
  to?: number;
  logs: ReadonlyArray<readonly [daysAgo: number, value: number, note?: string]>;
};

type DemoActivity = {
  title: string;
  status: "pending" | "doing" | "done";
  due?: number;
  goals?: readonly DemoGoal[];
};

type DemoPlan = {
  area: AreaId;
  vision: string;
  note?: string;
  closed?: boolean;
  shared?: boolean;
  activities: readonly DemoActivity[];
};

type DemoPerson = {
  name: string;
  paternal?: string;
  maternal?: string;
  email: string;
  status?: "pending" | "active" | "rejected" | "suspended";
  role?: "member" | "coach";
  isAdmin?: boolean;
  wheels?: ReadonlyArray<readonly [daysAgo: number, scores: readonly (number | null)[]]>;
  hasTargets?: boolean;
  plans?: readonly DemoPlan[];
  sharedWheels?: number;
  teams?: readonly TeamName[];
  isExtra?: boolean;
};

const TEAMS = {
  martes: {
    name: "Grupo de los martes",
    description: "Nos reunimos cada dos semanas para revisar avances.",
  },
  taller: { name: "Taller de fin de año", description: null },
} as const;

type TeamName = keyof typeof TEAMS;

const COACH = "coach@demo.test";

const COMMENTS = [
  {
    to: "lucia@demo.test",
    area: "salud",
    onPlan: false,
    daysAgo: 4,
    body: "Subiste un punto desde la rueda anterior. ¿Qué hiciste distinto este mes?",
  },
  {
    to: "lucia@demo.test",
    area: "finanzas",
    onPlan: true,
    daysAgo: 2,
    body: "Buen ritmo con el fondo. Mira si puedes empezar la libreta de gastos antes de enero.",
  },
] as const;

const every = (days: number, count: number, values: readonly number[]) =>
  Array.from({ length: count }, (_, i) => [i * days, values[i % values.length]] as const);

const LUCIA_PLANS: readonly DemoPlan[] = [
  {
    area: "finanzas",
    shared: true,
    vision: "Tengo tres meses de gastos ahorrados y ninguna deuda que me quite el sueño.",
    note: "El aguinaldo ayuda, pero lo que cuenta es el hábito de cada mes.",
    activities: [
      {
        title: "Armar mi fondo de emergencia",
        status: "doing",
        goals: [
          {
            title: "Ahorrar cada mes",
            unit: "Bs",
            target: 300,
            cadence: "monthly",
            from: 150,
            logs: [
              [2, 180, "Venta de la bicicleta"],
              [33, 300],
              [62, 150],
              [66, 90],
              [95, 320],
              [125, 200],
            ],
          },
          {
            title: "Reunir el fondo completo",
            unit: "Bs",
            target: 4000,
            cadence: "once",
            from: 150,
            to: -180,
            logs: [
              [2, 180],
              [33, 300],
              [62, 240],
              [95, 320],
              [125, 200],
            ],
          },
        ],
      },
      { title: "Pagar la tarjeta de crédito", status: "done", due: 20 },
      { title: "Anotar mis gastos en una libreta", status: "pending", due: -15 },
    ],
  },
  {
    area: "salud",
    shared: true,
    vision: "Subo las gradas sin cansarme y duermo de corrido.",
    activities: [
      {
        title: "Moverme todos los días",
        status: "doing",
        goals: [
          {
            title: "Caminar",
            unit: "minutos",
            target: 30,
            cadence: "daily",
            from: 40,
            logs: every(1, 24, [20, 30, 35, 30, 10, 40, 30]),
          },
          {
            title: "Bajar de peso",
            unit: "kg",
            start: 74,
            target: 68,
            cadence: "once",
            from: 90,
            to: -60,
            logs: [
              [3, 70.8],
              [24, 71.6],
              [45, 72.4],
              [70, 73.5],
            ],
          },
        ],
      },
      { title: "Hacerme el chequeo anual", status: "pending", due: 5 },
    ],
  },
  {
    area: "crecimiento",
    vision: "Leo por gusto y comparto lo que aprendo.",
    activities: [
      {
        title: "Leer antes de dormir",
        status: "doing",
        goals: [
          {
            title: "Leer",
            unit: "páginas",
            target: 70,
            cadence: "weekly",
            from: 60,
            logs: every(4, 14, [35, 40, 20, 45]),
          },
        ],
      },
    ],
  },
  {
    area: "amigos",
    vision: "Veo a mis amigas sin que tenga que pasar algo grave.",
    closed: true,
    activities: [
      { title: "Retomar los almuerzos de los viernes", status: "done" },
      { title: "Llamar a Paola por su cumpleaños", status: "done" },
    ],
  },
];

const TEAMMATES = [
  ["Álvaro", "Quispe"],
  ["Beatriz", "Salazar"],
  ["Camila", "Ríos"],
  ["Fernando", "Ortiz"],
  ["Gabriela", "Flores"],
  ["Hugo", "Montaño"],
  ["Isabel", "Crespo"],
  ["Jorge", "Ayala"],
  ["Karina", "Vega"],
  ["Luis", "Zeballos"],
  ["Mónica", "Arce"],
  ["Noelia", "Guzmán"],
] as const;

const wave = (person: number, area: number, wheel: number) =>
  Math.min(10, Math.max(1, 2 + ((person * 7 + area * 5 + person * area) % 7) + wheel));

const TEAMMATE_PEOPLE: readonly DemoPerson[] = TEAMMATES.map(([name, paternal], person) => ({
  name,
  paternal,
  email: `integrante${person + 1}@demo.test`,
  teams: person < 9 ? ["martes"] : ["martes", "taller"],
  sharedWheels: 3,
  isExtra: true,
  wheels: [200, 110, 8 + person * 5].map(
    (daysAgo, wheel) => [daysAgo, AREAS.map((_, area) => wave(person, area, wheel))] as const,
  ),
}));

const PEOPLE: readonly DemoPerson[] = [
  { name: "Admin", paternal: "Demo", email: "admin@demo.test", isAdmin: true },
  {
    name: "Carlos",
    paternal: "Vargas",
    maternal: "Quiroga",
    email: "coach@demo.test",
    role: "coach",
    wheels: [[12, [8, 8, 7, 6, 7, 5, 8, 9, 7, 8]]],
  },
  {
    name: "Lucía",
    paternal: "Mamani",
    maternal: "Rojas",
    email: "lucia@demo.test",
    hasTargets: true,
    teams: ["martes"],
    sharedWheels: 5,
    wheels: [
      [330, [4, 5, 6, 3, 5, 3, 6, 2, 2, 5]],
      [270, [5, 5, 6, 3, 4, 4, 6, 3, 3, 5]],
      [210, [5, 6, 7, 4, 5, 4, 5, 3, 3, 6]],
      [150, [6, 6, 7, 4, 6, 5, 6, 4, 4, 6]],
      [90, [6, 7, 7, 5, 7, 5, 7, 4, 5, 6]],
      [40, [7, 7, 8, 5, 7, 6, 7, 5, 5, 7]],
      [6, [7, 7, 8, 6, 8, 6, 7, 5, 6, 7]],
    ],
    plans: LUCIA_PLANS,
  },
  {
    name: "Diego",
    paternal: "Fernández",
    email: "diego@demo.test",
    hasTargets: true,
    teams: ["martes", "taller"],
    sharedWheels: 2,
    wheels: [
      [75, [6, 8, 4, 5, 3, 2, 4, 3, 7, 4]],
      [34, [6, 9, 3, 4, 3, 2, 4, 3, 8, 4]],
    ],
    plans: [
      {
        area: "familia",
        shared: true,
        vision: "Ceno en casa y estoy presente, sin el celular.",
        activities: [
          {
            title: "Cenar en casa",
            status: "doing",
            due: 3,
            goals: [
              {
                title: "Cenas en familia",
                unit: "cenas",
                target: 4,
                cadence: "weekly",
                from: 30,
                logs: every(5, 5, [1, 1, 2]),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Ximena",
    maternal: "Condori",
    email: "ximena@demo.test",
    teams: ["martes"],
    wheels: [[3, [5, null, 6, 7, null, 4, null, 3, 5, null]]],
  },
  { name: "Rosa", paternal: "Choque", email: "nueva@demo.test" },
  {
    name: "Marcos",
    paternal: "Suárez",
    maternal: "Peña",
    email: "pendiente@demo.test",
    status: "pending",
    wheels: [[1, [6, 5, 7, 6, 8, 5, 6, 4, 5, 6]]],
  },
  { name: "Elena", paternal: "Aguilar", email: "elena@demo.test", status: "pending" },
  { name: "Iván", paternal: "Torrez", email: "rechazada@demo.test", status: "rejected" },
  { name: "Nadia", paternal: "Paz", email: "suspendida@demo.test", status: "suspended" },
  ...TEAMMATE_PEOPLE,
];

const GOAL_ABOVE = [1, 2, 1, 3, 1, 2, 1, 2, 3, 1];
const clampScore = (score: number) => Math.min(10, score);

export async function fillDemo(connectionString: string): Promise<{ email: string; note: string }[]> {
  const client = new Client({ connectionString });
  await client.connect();
  const password = await hashPassword(DEMO_PASSWORD);
  try {
    await client.query("begin");
    for (const [index, person] of PEOPLE.entries()) {
      await addPerson(client, person, password, String(4_000_001 + index * 1_357));
    }
    for (const key of Object.keys(TEAMS) as TeamName[]) await addTeam(client, key);
    for (const comment of COMMENTS) await addComment(client, comment);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
  return PEOPLE.filter((person) => !person.isExtra).map(({ email, status = "active", role, isAdmin, wheels, plans }) => ({
    email,
    note: [
      status,
      isAdmin && "administrador",
      role === "coach" && "coach",
      `${wheels?.length ?? 0} ruedas`,
      `${plans?.length ?? 0} planes`,
    ]
      .filter(Boolean)
      .join(", "),
  }));
}

async function addPerson(
  client: Client,
  person: DemoPerson,
  password: string,
  nationalId: string,
) {
  const { rows } = await client.query<{ id: string }>(
    `insert into identity.users
       (first_names, paternal_surname, maternal_surname, email, national_id)
     values ($1, $2, $3, $4, $5) returning id`,
    [person.name, person.paternal ?? null, person.maternal ?? null, person.email, nationalId],
  );
  const { id } = rows[0];
  await client.query(
    `insert into identity.accounts (user_id, account_id, provider_id, password)
     values ($1::uuid, $1::uuid::text, 'credential', $2)`,
    [id, password],
  );
  const status = person.status ?? "active";
  await client.query(
    `update app.profiles
     set status = $2, role = $3, is_admin = $4, approved_at = case when $2 = 'active' then now() end
     where id = $1`,
    [id, status, person.role ?? "member", person.isAdmin ?? false],
  );

  const wheels = person.wheels ?? [];
  const firstShared = wheels.length - (person.sharedWheels ?? 0);
  for (const [position, [daysAgo, scores]] of wheels.entries()) {
    const wheelId = randomUUID();
    await client.query(
      `insert into app.wheels (id, user_id, status, visibility, taken_at, client_updated_at)
       values ($1, $2, 'saved', $4, now() - make_interval(days => $3), 'epoch')`,
      [wheelId, id, daysAgo, position >= firstShared ? "team" : "private"],
    );
    for (const [index, score] of scores.entries()) {
      if (score === null) continue;
      const goal = score + GOAL_ABOVE[index];
      await client.query(
        `insert into app.wheel_scores
           (wheel_id, area_id, current_score, desired_score, goal_score)
         values ($1, $2, $3, $4, $5)`,
        [
          wheelId,
          AREAS[index],
          score,
          person.hasTargets ? clampScore(goal + 1) : null,
          person.hasTargets ? clampScore(goal) : null,
        ],
      );
    }
  }
  for (const plan of person.plans ?? []) await addPlan(client, id, plan);
}

async function addPlan(client: Client, userId: string, plan: DemoPlan) {
  const { rows } = await client.query<{ id: string }>(
    `insert into app.area_plans
       (user_id, area_id, source_wheel_id, vision, note, created_at, archived_at, visibility)
     values (
       $1, $2,
       (
         select id from app.wheels where user_id = $1
         order by abs(extract(epoch from taken_at - (now() - interval '150 days')))
         limit 1
       ),
       $3, $4, now() - interval '150 days', case when $5 then now() - interval '20 days' end, $6
     )
     returning id`,
    [
      userId,
      plan.area,
      plan.vision,
      plan.note ?? null,
      plan.closed ?? false,
      plan.shared ? "team" : "private",
    ],
  );
  for (const [index, activity] of plan.activities.entries()) {
    const { rows: created } = await client.query<{ id: string }>(
      `insert into app.activities (area_plan_id, position, title, status, due_date)
       values ($1, $2, $3, $4, (now() at time zone 'America/La_Paz')::date - $5::integer)
       returning id`,
      [rows[0].id, index + 1, activity.title, activity.status, activity.due ?? null],
    );
    for (const goal of activity.goals ?? []) await addGoal(client, created[0].id, goal);
  }
}

async function addGoal(client: Client, activityId: string, goal: DemoGoal) {
  const { rows } = await client.query<{ id: string }>(
    `with today as (select (now() at time zone 'America/La_Paz')::date as day)
     insert into app.goals (activity_id, title, metric_unit, tracking_mode, start_value,
       target_value, cadence, start_date, end_date)
     select $1, $2, $3, $4, $5, $6, $7, day - $8::integer, day - $9::integer from today
     returning id`,
    [
      activityId,
      goal.title,
      goal.unit,
      goal.start === undefined ? "sum" : "latest",
      goal.start ?? null,
      goal.target,
      goal.cadence,
      goal.from,
      goal.to ?? null,
    ],
  );
  for (const [daysAgo, value, note] of goal.logs) {
    await client.query(
      `insert into app.progress_logs (id, goal_id, value, logged_on, note)
       values ($1, $2, $3, (now() at time zone 'America/La_Paz')::date - $4::integer, $5)`,
      [randomUUID(), rows[0].id, value, daysAgo, note ?? null],
    );
  }
}

async function addTeam(client: Client, key: TeamName) {
  const { name, description } = TEAMS[key];
  await client.query(
    `with coach as (select id from identity.users where email = $1),
     team as (
       insert into app.teams (created_by, name, description, created_at)
       select id, $2, $3, now() - interval '240 days' from coach returning id
     )
     insert into app.team_members (team_id, user_id, role, joined_at)
     select team.id, u.id, case when u.email = $1 then 'coach' else 'member' end,
            now() - interval '220 days'
     from team, identity.users u where u.email = $1 or u.email = any ($4)`,
    [
      COACH,
      name,
      description,
      PEOPLE.filter((person) => person.teams?.includes(key)).map((person) => person.email),
    ],
  );
}

async function addComment(client: Client, comment: (typeof COMMENTS)[number]) {
  const { to, area, onPlan, daysAgo, body } = comment;
  await client.query(
    `insert into app.comments (id, author_id, wheel_id, area_id, area_plan_id, body, created_at)
     select $1, coach.id,
       case when not $5 then (
         select id from app.wheels where user_id = person.id order by taken_at desc limit 1
       ) end,
       case when not $5 then $4 end,
       case when $5 then (
         select id from app.area_plans
         where user_id = person.id and area_id = $4 and archived_at is null
       ) end,
       $6, now() - make_interval(days => $7)
     from identity.users coach, identity.users person
     where coach.email = $2 and person.email = $3`,
    [randomUUID(), COACH, to, area, onPlan, body, daysAgo],
  );
}
