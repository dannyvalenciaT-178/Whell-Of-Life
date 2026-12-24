import type { Page } from "@playwright/test";
import { enter, expect, expectAccessible, test } from "./accounts";

test.use({ serviceWorkers: "allow" });

const isPrepared = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(async () => {
        const [name] = await caches.keys();
        if (!name || !navigator.serviceWorker.controller) return false;
        const saved = await (await caches.open(name)).keys();
        const loaded = performance
          .getEntriesByType("resource")
          .filter((entry) => entry.name.includes("/_next/static/"));
        return loaded.every((entry) => saved.some(({ url }) => url === entry.name));
      }),
    )
    .toBe(true);

test("la rueda se abre y se guarda sin conexión tras visitar solo la portada", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await isPrepared(page);
  await context.setOffline(true);

  await page.goto("/rueda");
  await expect(page.locator("[data-ready=true]")).toBeVisible();
  await page.getByRole("slider", { name: "Salud, actual" }).focus();
  await page.keyboard.press("7");
  await expect(page.getByText("Guardado en este dispositivo")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("slider", { name: "Salud, actual" })).toHaveAttribute(
    "aria-valuenow",
    "7",
  );
});

test("sin conexión se ve la última rueda, y al volver se sigue donde se estaba", async ({
  page,
  context,
  database,
}) => {
  const email = await enter(page, database);
  await database.query(
    `with w as (
       insert into app.wheels (user_id, status, taken_at)
       select id, 'saved', now() from identity.users where email = $1 returning id
     )
     insert into app.wheel_scores (wheel_id, area_id, current_score)
     select w.id, a.id, case a.id when 'finanzas' then 3 else 6 end from w, app.areas a`,
    [email],
  );
  await page.goto("/ruedas");
  await expect(page.getByRole("heading", { name: "Tu última rueda" })).toBeVisible();
  await isPrepared(page);
  await context.setOffline(true);

  await page.getByRole("link", { name: "Plan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Estás sin conexión" })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Rueda del / })).toBeVisible();
  await expect(page.getByText("Tu sesión sigue abierta.")).toBeVisible();
  await expectAccessible(page);

  await context.setOffline(false);
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page).toHaveURL("/plan");
  await expect(page.getByRole("heading", { name: "Mi plan" })).toBeVisible();
});

test("no se guarda en el dispositivo ninguna página privada", async ({ page, database }) => {
  await enter(page, database, { name: "Privadísima" });
  await page.goto("/ruedas");
  await isPrepared(page);
  await page.goto("/cuenta");
  await expect(page.getByText("Hola, Privadísima")).toBeVisible();
  await page.goto("/rueda");
  const saved = await page.evaluate(async () => {
    const [name] = await caches.keys();
    const cache = await caches.open(name);
    const pages = (await cache.keys()).filter(({ url }) => !url.includes("/_next/static/"));
    return Promise.all(
      pages.map(async ({ url }) => ({
        path: new URL(url).pathname,
        text: await (await cache.match(url, { ignoreVary: true }))!.text(),
      })),
    );
  });
  expect(saved.map(({ path }) => path).sort()).toEqual(["/rueda", "/sin-conexion"]);
  for (const { text } of saved) expect(text).not.toContain("Privadísima");
});

test("la aplicación se puede instalar", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator("link[rel=manifest]").getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/ruedas", lang: "es" });
  for (const { src } of manifest.icons) expect((await request.get(src)).ok()).toBe(true);
});
