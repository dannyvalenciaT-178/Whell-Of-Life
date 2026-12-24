import { readFile } from "node:fs/promises";
import {
  enter,
  expect,
  expectAccessible,
  newEmail,
  newNationalId,
  PASSWORD,
  signIn,
  test,
} from "./accounts";

test("sin aceptar el aviso de privacidad no se crea la cuenta", async ({ page, database }) => {
  const email = newEmail();
  await page.goto("/registro");
  await page.getByLabel("Nombres").fill("Lucía");
  await page.getByLabel("Apellido paterno").fill("Mamani");
  await page.getByLabel("Carnet de identidad").fill(newNationalId());
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("checkbox", { name: /aviso de privacidad/ })).toBeFocused();

  const response = await page.request.post("/api/auth/sign-up/email", {
    data: {
      name: "Lucía",
      paternalSurname: "Mamani",
      nationalId: newNationalId(),
      email,
      password: PASSWORD,
    },
  });
  expect(response.status()).toBe(400);
  expect((await response.json()).code).toBe("PRIVACY_REQUIRED");
  const { rows } = await database.query("select from identity.users where email = $1", [email]);
  expect(rows).toHaveLength(0);
});

test("la aceptación queda registrada y nadie puede reescribirla", async ({
  page,
  database,
  baseURL,
}) => {
  const email = await enter(page, database);
  const response = await page.request.post("/api/auth/update-user", {
    headers: { origin: baseURL! },
    data: { privacyVersion: "otra" },
  });
  expect(response.status()).toBe(400);
  const { rows } = await database.query(
    `select privacy_version, privacy_accepted_at > now() - interval '1 minute' as recent
     from identity.users where email = $1`,
    [email],
  );
  expect(rows).toEqual([{ privacy_version: "2026-12", recent: true }]);
});

test("descargar los datos y eliminar la cuenta", async ({ page, database }) => {
  const email = await enter(page, database);
  await page.goto("/cuenta");
  await expectAccessible(page);
  const waiting = page.waitForEvent("download");
  await page.getByRole("link", { name: "Descargar mis datos" }).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toMatch(/^wheel-of-life-mis-datos-\d{4}-\d\d-\d\d\.json$/);
  const data = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(data.cuenta.correo).toBe(email);

  await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
  const dialog = page.getByRole("dialog");
  await expectAccessible(page);
  await dialog.getByLabel("Contraseña").fill("no es esta");
  await dialog.getByRole("button", { name: "Eliminar para siempre" }).click();
  await expect(dialog.getByText("La contraseña no es correcta.")).toBeVisible();
  await dialog.getByLabel("Contraseña").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Eliminar para siempre" }).click();
  await expect(page).toHaveURL("/");

  const { rows } = await database.query("select from identity.users where email = $1", [email]);
  expect(rows).toHaveLength(0);
  await signIn(page, email);
  await expect(page.getByText("El correo o la contraseña no son correctos.")).toBeVisible();
});

test("eliminar la cuenta exige la contraseña", async ({ page, database, baseURL }) => {
  await enter(page, database);
  await page.waitForTimeout(1500);
  const response = await page.request.post("/api/auth/delete-user", {
    headers: { origin: baseURL! },
    data: {},
  });
  expect(response.status()).toBe(400);
  expect((await response.json()).code).toBe("SESSION_EXPIRED");
});

test("sin sesión no hay datos que descargar", async ({ page }) => {
  await page.goto("/cuenta/datos");
  await expect(page).toHaveURL("/ingresar");
});

test("las respuestas llevan cabeceras de seguridad", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["strict-transport-security"]).toBeTruthy();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
  expect((await request.get("/api/salud")).status()).toBe(200);
});
