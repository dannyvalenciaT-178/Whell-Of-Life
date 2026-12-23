import type { Page } from "@playwright/test";
import type { Pool } from "pg";
import { createAccount, enter, expect, expectAccessible, PASSWORD, test } from "./accounts";

async function addActivity(page: Page, title: string) {
  await page.getByRole("button", { name: "Añadir actividad" }).click();
  await page.getByLabel("¿Qué vas a hacer?").fill(title);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

const goalForm = (page: Page) =>
  page.locator("form").filter({ has: page.getByLabel("¿Qué vas a medir?") });

async function addSavingsGoal(page: Page, activity: string) {
  await page.getByRole("button", { name: `Añadir meta a ${activity}` }).click();
  const form = goalForm(page);
  await form.getByLabel("¿Qué vas a medir?").fill("Ahorrar");
  await form.getByLabel("Objetivo").fill("300");
  await form.getByLabel("Unidad").fill("Bs");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("0 de 300 Bs este mes")).toBeVisible();
}

async function logProgress(page: Page, goal: string, value: string) {
  await page.getByRole("button", { name: `Registrar avance de ${goal}` }).click();
  await page.getByLabel(/^¿(Cuánto sumas|En cuánto estás)\?/).fill(value);
  await page.getByRole("button", { name: "Registrar", exact: true }).click();
}

async function addWheel(database: Pool, email: string) {
  await database.query(
    `with w as (
       insert into app.wheels (user_id, status, taken_at, client_updated_at)
       select id, 'saved', now(), 'epoch' from identity.users where email = $1 returning id
     )
     insert into app.wheel_scores (wheel_id, area_id, current_score, goal_score)
     select w.id, a.id, case a.id when 'finanzas' then 3 else 6 end, 8 from w, app.areas a`,
    [email],
  );
}

const bar = (page: Page, name: string) => page.getByRole("progressbar", { name });

test("de la rueda al plan: actividades, meta y avance en el anillo", async ({ page, database }) => {
  const email = await enter(page, database);
  await addWheel(database, email);
  await page.goto("/ruedas");
  await page.getByRole("link", { name: "Ir al plan de Finanzas" }).click();
  await expect(page.getByRole("heading", { name: "Finanzas", level: 1 })).toBeVisible();
  await expect(page.getByText("Hoy: 3 · Meta: 8")).toBeVisible();

  await page.getByLabel("Descríbelo como si ya fuera así").fill("Duermo sin deudas.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Guardado.")).toBeVisible();

  await addActivity(page, "Armar mi fondo");
  await addSavingsGoal(page, "Armar mi fondo");
  await expect(page.getByRole("radio", { name: "Pendiente" })).toBeChecked();
  await logProgress(page, "Ahorrar", "150.5");
  await expect(page.getByText("150,5 de 300 Bs este mes")).toBeVisible();
  await expect(page.getByText("Avance registrado.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "En curso" })).toBeChecked();
  await expect(bar(page, "Avance de Finanzas")).toHaveAttribute("aria-valuenow", "50");
  await page.getByText("Registros y ajustes").click();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Mi plan", exact: true }).click();
  await expect(page.locator("[data-progress]")).toHaveCount(1);
  await expect(page.locator("[data-progress='50']")).toBeVisible();
  await expect(page.getByRole("link", { name: /Finanzas 1 actividad · 50 %/ })).toBeVisible();
  await logProgress(page, "Ahorrar", "200");
  await expect(page.locator("[data-progress='100']")).toBeVisible();
  await expectAccessible(page);

  await page.reload();
  await page.getByRole("link", { name: /Finanzas 1 actividad · 100 %/ }).click();
  await expect(page.getByLabel("Descríbelo como si ya fuera así")).toHaveValue(
    "Duermo sin deudas.",
  );
});

test("tres actividades como máximo, y una hecha cuenta completa", async ({ page, database }) => {
  await enter(page, database);
  await page.goto("/plan/salud");
  for (const title of ["Caminar", "Dormir mejor", "Ir al médico"]) await addActivity(page, title);
  await expect(page.getByText("Ya tienes 3 actividades en esta área.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Añadir actividad" })).toBeHidden();

  await page
    .getByRole("group", { name: "Estado de Caminar" })
    .getByRole("radio", { name: "Hecha" })
    .check();
  await expect(bar(page, "Avance de Salud")).toHaveAttribute("aria-valuenow", "33");

  await page.getByRole("button", { name: "Eliminar actividad: Ir al médico" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByRole("heading", { name: "Ir al médico" })).toBeHidden();
  await expect(bar(page, "Avance de Salud")).toHaveAttribute("aria-valuenow", "50");
  await expect(page.getByRole("button", { name: "Añadir actividad" })).toBeVisible();
});

test("una meta de llegar a un valor se corrige y se edita", async ({ page, database }) => {
  await enter(page, database);
  await page.goto("/plan/salud");
  await addActivity(page, "Comer mejor");
  await page.getByRole("button", { name: "Añadir meta a Comer mejor" }).click();
  const form = goalForm(page);
  await form.getByLabel("¿Qué vas a medir?").fill("Mi peso");
  await form.getByText("Llegar a un valor").click();
  await form.getByLabel("Valor de hoy").fill("80");
  await form.getByLabel("Objetivo").fill("80");
  await form.getByLabel("Unidad").fill("kg");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(form.getByRole("alert")).toHaveText(
    "El objetivo debe ser distinto del valor de hoy.",
  );
  await form.getByLabel("Objetivo").fill("70");
  await expectAccessible(page);
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Vas en 80 kg, de 80 a 70 kg")).toBeVisible();

  await logProgress(page, "Mi peso", "75");
  await expect(bar(page, "Avance de Mi peso")).toHaveAttribute("aria-valuenow", "50");
  await page.getByText("Registros y ajustes").click();
  await page.getByRole("button", { name: "Editar: Mi peso" }).click();
  await form.getByLabel("Objetivo").fill("60");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(bar(page, "Avance de Mi peso")).toHaveAttribute("aria-valuenow", "25");
  await page.getByRole("button", { name: /^Quitar el registro de 75 kg/ }).click();
  await expect(bar(page, "Avance de Mi peso")).toHaveAttribute("aria-valuenow", "0");
});

test("sin conexión no se pierde lo escrito ni se duplica al reintentar", async ({
  page,
  database,
}) => {
  const email = await enter(page, database);
  await page.goto("/plan/finanzas");
  await addActivity(page, "Ahorrar más");
  await addSavingsGoal(page, "Ahorrar más");
  await page.route("**/plan/finanzas", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await route.fetch();
    await route.abort();
  });
  await logProgress(page, "Ahorrar", "100");
  await expect(page.getByText("No hay conexión. Inténtalo de nuevo.")).toBeVisible();
  await expect(page.getByLabel("¿Cuánto sumas? (Bs)")).toHaveValue("100");
  await page.unroute("**/plan/finanzas");
  await page.getByRole("button", { name: "Registrar", exact: true }).click();
  await expect(page.getByText("100 de 300 Bs este mes")).toBeVisible();
  const { rows } = await database.query(
    `select l.value::int from app.progress_logs l
     join app.goals g on g.id = l.goal_id join app.activities a on a.id = g.activity_id
     join app.area_plans p on p.id = a.area_plan_id join identity.users u on u.id = p.user_id
     where u.email = $1`,
    [email],
  );
  expect(rows).toEqual([{ value: 100 }]);
});

test("cerrar un plan lo archiva y deja empezar otro", async ({ page, database }) => {
  await enter(page, database);
  await page.goto("/plan/amigos");
  const vision = page.getByLabel("Descríbelo como si ya fuera así");
  await vision.fill("Nos vemos cada mes.");
  await addActivity(page, "Llamar a Paola");
  await expect(vision).toHaveValue("Nos vemos cada mes.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Guardado.")).toBeVisible();
  await page.getByRole("button", { name: "Cerrar este plan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cerrar plan" }).click();
  const closed = page.getByRole("region", { name: "Planes anteriores" });
  await expect(closed.getByText("Llamar a Paola")).toBeVisible();
  await expect(vision).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Llamar a Paola" })).toBeHidden();
  await expectAccessible(page);

  await addActivity(page, "Organizar una cena");
  await closed.getByRole("button", { name: /^Eliminar el plan/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(closed).toBeHidden();
  await expect(page.getByRole("heading", { name: "Organizar una cena" })).toBeVisible();
});

test("sin aprobación no hay plan, y un área inventada no existe", async ({ page, database }) => {
  await page.goto("/plan");
  await expect(page).toHaveURL("/ingresar");
  const email = await createAccount(page, database, { status: "pending" });
  await page.request.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD } });
  await page.goto("/plan/salud");
  await expect(page).toHaveURL("/ruedas");
  await expect(page.getByText("Tu cuenta espera aprobación")).toBeVisible();

  await database.query(
    `update app.profiles set status = 'active'
     where id = (select id from identity.users where email = $1)`,
    [email],
  );
  await page.goto("/plan/hogar");
  await expect(page.getByText("No encontramos esta página")).toBeVisible();
});
