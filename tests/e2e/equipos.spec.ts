import type { Browser, Page } from "@playwright/test";
import type { Pool } from "pg";
import {
  enter,
  expect,
  expectAccessible,
  fillSignUp,
  mailLink,
  newEmail,
  test,
} from "./accounts";

const newPage = async (browser: Browser) => (await browser.newContext()).newPage();

async function createTeam(page: Page, name: string) {
  await page.goto("/equipos");
  await page.getByRole("button", { name: "Crear equipo" }).click();
  await page.getByLabel("Nombre del equipo").fill(name);
  await page.getByRole("button", { name: "Crear equipo" }).click();
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  return page.url();
}

async function createLink(page: Page) {
  await page.getByRole("link", { name: "Invitar personas" }).click();
  await page.getByRole("button", { name: "Crear enlace" }).click();
  return page.getByLabel("Enlace de invitación").inputValue();
}

async function addWheel(database: Pool, email: string, daysAgo = 0) {
  const { rows } = await database.query<{ id: string }>(
    `with w as (
       insert into app.wheels (user_id, status, taken_at, client_updated_at)
       select id, 'saved', now() - make_interval(days => $2), 'epoch'
       from identity.users where email = $1 returning id
     ), scores as (
       insert into app.wheel_scores (wheel_id, area_id, current_score)
       select w.id, a.id, case a.id when 'finanzas' then 3 else 6 end from w, app.areas a
     )
     select id from w`,
    [email, daysAgo],
  );
  return rows[0].id;
}

async function join(database: Pool, teamUrl: string, email: string, shared = false) {
  const team = teamUrl.split("/").at(-1);
  await database.query(
    `insert into app.team_members (team_id, user_id)
     select $1, id from identity.users where email = $2`,
    [team, email],
  );
  if (shared) {
    await database.query(
      `update app.wheels set visibility = 'team'
       where user_id = (select id from identity.users where email = $1)`,
      [email],
    );
  }
}

test("del enlace del coach al comentario, y dejar de compartir", async ({
  page,
  browser,
  database,
}) => {
  await enter(page, database, { role: "coach", name: "Carlos" });
  const teamUrl = await createTeam(page, "Grupo piloto");
  await expect(page.getByText("Todavía no hay integrantes.")).toBeVisible();
  const link = await createLink(page);
  await expectAccessible(page);

  const guest = await newPage(browser);
  const email = newEmail();
  await guest.goto(link);
  await expect(guest.getByText("Es para unirte al equipo Grupo piloto, de Carlos Flores.")).toBeVisible();
  await expectAccessible(guest);
  await guest.getByRole("link", { name: "Crear cuenta" }).click();
  await fillSignUp(guest, email);
  await guest.goto(await mailLink(email, "Confirma tu correo"));
  await guest.getByRole("button", { name: "Unirme al equipo" }).click();
  await expect(guest).toHaveURL("/equipos");
  await expect(guest.getByText("Con Carlos Flores")).toBeVisible();

  const wheelId = await addWheel(database, email);
  await page.goto(teamUrl);
  await expect(page.getByText("Nadie ha compartido una rueda en estas fechas.")).toBeVisible();
  await expect(page.getByText("Sin rueda compartida en estas fechas")).toBeVisible();

  await guest.goto(`/ruedas/${wheelId}`);
  await expect(guest.getByText("Privada: solo tú puedes verla.")).toBeVisible();
  await guest.getByRole("button", { name: "Compartir con mi coach" }).click();
  await expect(guest.getByRole("dialog")).toContainText("Podrá verlo: Carlos Flores.");
  await expectAccessible(guest);
  await guest.getByRole("dialog").getByRole("button", { name: "Compartir" }).click();
  await expect(guest.getByText("Compartida con Carlos Flores.")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("img", { name: "Rueda promedio del equipo" })).toBeVisible();
  await expect(page.getByRole("row", { name: /^Finanzas 3,0 3 1$/ })).toBeVisible();
  await page.getByRole("region", { name: "Mapa de calor" }).getByRole("link", { name: "Lucía Mamani" }).click();
  await expect(page.getByRole("heading", { name: "Lucía Mamani", level: 1 })).toBeVisible();
  await page.getByRole("combobox", { name: "Área" }).selectOption("Finanzas");
  await page.getByLabel("Escribe un comentario").fill("¿Qué te ayudaría a subir un punto?");
  await page.getByRole("button", { name: "Comentar" }).click();
  await expect(page.getByText("Comentario enviado.")).toBeVisible();
  await expect(page.getByLabel("Escribe un comentario")).toHaveValue("");
  await expectAccessible(page);
  const personUrl = page.url();

  await guest.goto("/ruedas");
  await expect(guest.getByRole("heading", { name: "Comentarios recientes de tu coach" })).toBeVisible();
  await expectAccessible(guest);
  await guest.getByRole("link", { name: "Ver el comentario: Sobre Finanzas" }).click();
  const comment = guest.getByRole("listitem").filter({ hasText: "¿Qué te ayudaría a subir un punto?" });
  await expect(guest).toHaveURL(`/ruedas/${wheelId}`);
  await expect(comment).toBeVisible();
  await guest.getByRole("button", { name: "Dejar de compartir" }).click();
  await expect(
    guest.getByRole("status").filter({ hasText: "Privada: solo tú puedes verla." }),
  ).toBeVisible();

  await page.goto(personUrl);
  await expect(page.getByText("Todavía no comparte ninguna rueda.")).toBeVisible();
  await expect(page.getByText("¿Qué te ayudaría a subir un punto?")).toBeHidden();
});

test("compartir un plan muestra sus metas al coach, en solo lectura", async ({
  page,
  browser,
  database,
}) => {
  await enter(page, database, { role: "coach", name: "Carlos" });
  const teamUrl = await createTeam(page, "Equipo con planes");
  const member = await newPage(browser);
  const email = await enter(member, database, { name: "Diego" });
  await member.goto("/plan/salud");
  await member.getByRole("button", { name: "Añadir actividad" }).click();
  await member.getByLabel("¿Qué vas a hacer?").fill("Caminar cada mañana");
  await member.keyboard.press("Enter");
  await expect(member.getByRole("heading", { name: "Caminar cada mañana" })).toBeVisible();
  await expect(member.getByRole("button", { name: "Compartir con mi coach" })).toBeHidden();

  await join(database, teamUrl, email);
  await member.reload();
  await member.getByRole("button", { name: "Compartir con mi coach" }).click();
  await member.getByRole("dialog").getByRole("button", { name: "Compartir" }).click();
  await expect(member.getByText("Compartido con Carlos Flores.")).toBeVisible();

  await page.goto(teamUrl);
  await page.getByRole("link", { name: "Diego Flores" }).click();
  const plans = page.getByRole("region", { name: "Planes compartidos" });
  await expect(plans.getByText("Caminar cada mañana")).toBeVisible();
  await expect(plans.getByRole("radio")).toHaveCount(0);
  await plans.getByLabel("Comenta el plan de Salud").fill("Buen comienzo.");
  await plans.getByRole("button", { name: "Comentar" }).click();
  await expect(plans.getByText("Buen comienzo.")).toBeVisible();
  await expectAccessible(page);

  await member.reload();
  await expect(member.getByText("Buen comienzo.")).toBeVisible();
  await expectAccessible(member);

  await member.goto(teamUrl);
  await expect(member.getByText("Compartes 0 ruedas y 1 plan.")).toBeVisible();
  await expectAccessible(member);
  await member.getByRole("button", { name: "Salir del equipo" }).click();
  await member.getByRole("dialog").getByRole("button", { name: "Salir del equipo" }).click();
  await expect(member).toHaveURL("/equipos");
  await expect(member.getByText("Aún no estás en ningún equipo.")).toBeVisible();
  await member.goto("/plan/salud");
  await expect(member.getByRole("heading", { name: "Actividades" })).toBeVisible();
  await expect(member.getByText("Compartido con")).toBeHidden();
  await page.reload();
  await expect(page.getByText("No encontramos esta página")).toBeVisible();
});

test("el panel filtra por área y fechas, y pagina", async ({ page, browser, database }) => {
  await enter(page, database, { role: "coach" });
  const teamUrl = await createTeam(page, "Equipo grande");
  const member = await newPage(browser);
  const email = await enter(member, database, { name: "Zulma" });
  await addWheel(database, email, 100);
  await addWheel(database, email, 1);
  await join(database, teamUrl, email, true);
  await database.query(
    `with people as (
       insert into identity.users (first_names, paternal_surname, email, email_verified)
       select 'Integrante ' || lpad(n::text, 2, '0'), 'Prueba', gen_random_uuid() || '@ejemplo.test', true
       from generate_series(1, 26) n returning id
     )
     select count(*) from people`,
  );
  const { rows } = await database.query<{ id: string }>(
    `select u.id from identity.users u
     where u.paternal_surname = 'Prueba'
       and not exists (select from app.team_members m where m.user_id = u.id)
     limit 26`,
  );
  const ids = rows.map(({ id }) => id);
  await database.query("update app.profiles set status = 'active' where id = any ($1)", [ids]);
  await database.query(
    "insert into app.team_members (team_id, user_id) select $1, unnest($2::uuid[])",
    [teamUrl.split("/").at(-1), ids],
  );

  await page.goto(teamUrl);
  const map = page.getByRole("region", { name: "Mapa de calor" });
  await expect(map.getByRole("link")).toHaveCount(25);
  await expect(map.getByRole("link", { name: "Zulma Flores" })).toBeHidden();
  await expect(page.getByText("Última rueda compartida de 1 de 27 integrantes")).toBeVisible();
  await expect(page.getByRole("img", { name: /, promedio por mes: / })).toHaveCount(10);
  await expectAccessible(page);
  await page.getByRole("link", { name: "Ver más integrantes" }).click();
  await expect(map.getByRole("link", { name: "Zulma Flores" })).toBeVisible();
  await expect(map.getByRole("link")).toHaveCount(2);

  await page.getByLabel("Área").selectOption("Finanzas");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page).toHaveURL(/area=finanzas/);
  await expect(map.getByRole("link").first()).toHaveText("Zulma Flores");
  await expect(page.getByRole("img", { name: /^Finanzas, promedio por mes: / })).toBeVisible();
  await expect(page.getByRole("img", { name: /, promedio por mes: / })).toHaveCount(1);
  await expectAccessible(page);
  await page.getByRole("link", { name: "Quitar filtros" }).click();
  await expect(page).toHaveURL(teamUrl);
});

test("un equipo ajeno no existe, y solo un coach los crea", async ({ page, browser, database }) => {
  await enter(page, database, { role: "coach" });
  const teamUrl = await createTeam(page, "Equipo cerrado");
  const member = await newPage(browser);
  const email = await enter(member, database);
  await join(database, teamUrl, email);
  const { rows } = await database.query("select id from identity.users where email = $1", [email]);
  const personUrl = `${teamUrl}/personas/${rows[0].id}`;

  const stranger = await newPage(browser);
  await enter(stranger, database, { role: "coach" });
  for (const url of [teamUrl, `${teamUrl}/ajustes`, personUrl]) {
    await stranger.goto(url);
    await expect(stranger.getByText("No encontramos esta página")).toBeVisible();
  }
  for (const url of [`${teamUrl}/ajustes`, personUrl]) {
    await member.goto(url);
    await expect(member.getByText("No encontramos esta página")).toBeVisible();
  }
  await member.goto("/equipos");
  await expect(member.getByRole("link", { name: "Equipo cerrado" })).toBeVisible();
  await expect(member.getByRole("button", { name: "Crear equipo" })).toBeHidden();
});

test("archivar corta el acceso y anula los enlaces", async ({ page, browser, database }) => {
  await enter(page, database, { role: "coach" });
  await createTeam(page, "Equipo temporal");
  const link = await createLink(page);
  await page.getByRole("button", { name: "Archivar equipo" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archivar equipo" }).click();
  await expect(page).toHaveURL("/equipos");
  await expect(page.getByText("Archivado · 0 integrantes")).toBeVisible();

  const member = await newPage(browser);
  await enter(member, database);
  await member.goto(link);
  await expect(member.getByText("Esta invitación fue anulada.")).toBeVisible();

  await page.getByRole("button", { name: "Reactivar equipo: Equipo temporal" }).click();
  await expect(page.getByRole("link", { name: "Equipo temporal" })).toBeVisible();
  await member.reload();
  await member.getByRole("button", { name: "Unirme al equipo" }).click();
  await expect(member).toHaveURL("/equipos");
  await member.goto(link);
  await expect(member.getByText("Ya eres parte del equipo Equipo temporal.")).toBeVisible();
});
