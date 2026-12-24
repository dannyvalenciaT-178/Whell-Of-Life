import type { Page } from "@playwright/test";
import type { Pool } from "pg";
import { enter, expect, expectAccessible, openAccountMenu, PASSWORD, test } from "./accounts";

async function addWheels(database: Pool, email: string, list: { days: number; score: number }[]) {
  for (const { days, score } of list) {
    await database.query(
      `with w as (
         insert into app.wheels (user_id, status, taken_at, client_updated_at)
         select id, 'saved', now() - make_interval(days => $2), 'epoch'
         from identity.users where email = $1 returning id
       )
       insert into app.wheel_scores (wheel_id, area_id, current_score)
       select w.id, a.id, least(10, $3 + a.position % 3) from w, app.areas a`,
      [email, days, score],
    );
  }
}

async function openEditor(page: Page) {
  await page.goto("/ruedas/nueva");
  await expect(page.locator("[data-ready=true]")).toBeVisible();
}

async function score(page: Page, area: string, key: string) {
  await page.getByRole("slider", { name: `${area}, actual`, exact: true }).focus();
  await page.keyboard.press(key);
}

const slider = (page: Page, area: string) =>
  page.getByRole("slider", { name: `${area}, actual`, exact: true });

test("guardar dos ruedas y compararlas", async ({ page, database }) => {
  await enter(page, database);
  await page.goto("/ruedas");
  await expect(page.getByText("Aún no tienes ruedas guardadas")).toBeVisible();
  await page.getByRole("link", { name: "Evaluar mi rueda" }).click();
  await expect(page.locator("[data-ready=true]")).toBeVisible();
  await score(page, "Salud", "4");
  await score(page, "Amor", "8");
  await page.getByRole("button", { name: "Guardar rueda" }).click();
  await expect(page.getByRole("heading", { name: "Rueda guardada" })).toBeVisible();
  await expect(page.getByText("Cambios desde la anterior")).toBeHidden();

  await openEditor(page);
  await expect(page.getByText("0 de 10 áreas puntuadas")).toBeVisible();
  await score(page, "Salud", "7");
  await score(page, "Amor", "6");
  await page.getByRole("button", { name: "Guardar rueda" }).click();
  await expect(page.getByRole("row", { name: /Salud 4 7 Subió 3 puntos/ })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Comparar con la anterior" }).click();
  await expect(page.getByRole("img", { name: /^Rueda del .* sobre la del / })).toBeVisible();
  await expect(page.getByRole("row", { name: /Amor 8 6 Bajó 2 puntos/ })).toBeVisible();
  await expect(page.locator("[data-mark=desired]")).toHaveCount(2);
  await expectAccessible(page);

  await page.getByRole("link", { name: "Ruedas", exact: true }).click();
  await expect(page.getByText("Mayor mejora")).toContainText("Salud");
  await expect(page.getByRole("region", { name: "Historial" }).getByRole("link")).toHaveCount(2);
  await expect(page.getByText("Tienes una rueda en curso")).toBeHidden();
  await expectAccessible(page);
});

test("el borrador pasa de un dispositivo a otro", async ({ page, browser, database }) => {
  const email = await enter(page, database);
  await openEditor(page);
  await score(page, "Finanzas", "3");
  await expect(page.getByText("Guardado en tu cuenta")).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await other.request.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD } });
  await other.goto("/ruedas");
  await expect(other.getByText("Tienes una rueda en curso")).toBeVisible();
  await other.getByRole("link", { name: "Continuar" }).click();
  await expect(slider(other, "Finanzas")).toHaveAttribute("aria-valuetext", "3 de 10");
  await score(other, "Finanzas", "6");
  await expect(other.getByText("Guardado en tu cuenta")).toBeVisible();

  await page.reload();
  await expect(slider(page, "Finanzas")).toHaveAttribute("aria-valuetext", "6 de 10");
});

test("sin conexión sigue en el dispositivo y se envía al volver", async ({
  page,
  context,
  database,
}) => {
  const email = await enter(page, database);
  await openEditor(page);
  await context.setOffline(true);
  await score(page, "Familia", "9");
  await expect(page.getByText("Sin conexión con tu cuenta")).toBeVisible();
  await page.getByRole("button", { name: "Guardar rueda" }).click();
  await expect(page.getByText("No hay conexión. Inténtalo de nuevo.")).toBeVisible();
  await expect(slider(page, "Familia")).toHaveAttribute("aria-valuetext", "9 de 10");

  await context.setOffline(false);
  await expect(page.getByText("Guardado en tu cuenta")).toBeVisible();
  const { rows } = await database.query(
    `select s.area_id, s.current_score from app.wheel_scores s
     join app.wheels w on w.id = s.wheel_id join identity.users u on u.id = w.user_id
     where u.email = $1 order by s.area_id`,
    [email],
  );
  expect(rows).toEqual([
    { area_id: "familia", current_score: 9 },
  ]);
});

test("arrastrar en la cuenta no hace peticiones", async ({ page, database }) => {
  await enter(page, database);
  await openEditor(page);
  await page.waitForLoadState("networkidle");
  const svg = page.getByRole("group", { name: "Rueda de la vida" });
  await svg.scrollIntoViewIfNeeded();
  const box = (await svg.boundingBox())!;
  const at = (radius: number) => ({
    x: box.x + box.width / 2 + radius * (box.width / 400) * Math.sin(Math.PI / 10),
    y: box.y + box.height / 2 - radius * (box.width / 400) * Math.cos(Math.PI / 10),
  });
  await page.mouse.move(at(30).x, at(30).y);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.mouse.down();
  await page.mouse.move(at(120).x, at(120).y, { steps: 15 });
  expect(requests).toEqual([]);
  await page.mouse.up();
  await expect(page.getByText("Guardado en tu cuenta")).toBeVisible();
  expect(requests).toHaveLength(1);
});

test("nadie más abre una rueda ajena", async ({ page, browser, database }) => {
  const email = await enter(page, database);
  await addWheels(database, email, [{ days: 1, score: 5 }]);
  await page.goto("/ruedas");
  await page.getByRole("region", { name: "Historial" }).getByRole("link").click();
  await expect(page.getByRole("heading", { name: "Rueda guardada" })).toBeVisible();
  const url = page.url();

  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(url);
  await expect(stranger).toHaveURL("/ingresar");
  await enter(stranger, database);
  await stranger.goto(url);
  await expect(stranger.getByText("No encontramos esta página")).toBeVisible();
});

test("el historial se pagina y una rueda se puede eliminar", async ({ page, database }) => {
  const email = await enter(page, database);
  await addWheels(
    database,
    email,
    Array.from({ length: 13 }, (_, i) => ({ days: i + 1, score: i % 7 })),
  );
  await page.goto("/ruedas");
  const cards = page.getByRole("region", { name: "Historial" }).getByRole("link");
  await expect(cards).toHaveCount(12);
  await page.getByRole("link", { name: "Ver anteriores" }).click();
  await expect(cards).toHaveCount(1);
  await cards.click();
  await page.getByRole("button", { name: "Eliminar rueda" }).click();
  await page.getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(page).toHaveURL("/ruedas");
  await expect(cards).toHaveCount(12);
  await expect(page.getByRole("link", { name: "Ver anteriores" })).toBeHidden();
});

test("la evolución se recorre y se reproduce", async ({ page, database }) => {
  const email = await enter(page, database);
  await addWheels(database, email, [
    { days: 60, score: 2 },
    { days: 30, score: 4 },
    { days: 1, score: 7 },
  ]);
  await page.goto("/ruedas/evolucion");
  await expect(page.getByText("3 de 3")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("slider", { name: "Rueda mostrada" }).press("Home");
  await expect(page.getByText("1 de 3")).toBeVisible();
  await page.getByRole("button", { name: "Reproducir" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(page.getByText("3 de 3")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reproducir" })).toBeVisible();
  await page.getByText("Ver los datos en una tabla").click();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(4);
  await expectAccessible(page);
});

test("cerrar sesión no deja el borrador de la cuenta en el dispositivo", async ({
  page,
  database,
}) => {
  await enter(page, database);
  await openEditor(page);
  await score(page, "Salud", "2");
  await expect(page.getByText("Guardado en tu cuenta")).toBeVisible();
  await openAccountMenu(page);
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/");
  const left = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const request = indexedDB.open("wheel-of-life");
        request.onsuccess = () => {
          const reading = request.result.transaction(["drafts", "wheels"]);
          const stores = ["drafts", "wheels"].map((name) => reading.objectStore(name).getAllKeys());
          reading.oncomplete = () =>
            resolve([...stores.flatMap(({ result }) => result), ...Object.keys(localStorage)]);
        };
      }),
  );
  expect(left).toEqual([]);
});
