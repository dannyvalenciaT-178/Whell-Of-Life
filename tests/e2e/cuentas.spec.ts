import {
  createAccount,
  expect,
  expectAccessible,
  fillSignUp,
  newEmail,
  newNationalId,
  openAccountMenu,
  PASSWORD,
  signIn,
  test,
} from "./accounts";

test("de la rueda sin cuenta a la cuenta aprobada", async ({ page, browser, database }) => {
  const email = newEmail();
  await page.goto("/rueda");
  await expect(page.locator("[data-ready=true]")).toBeVisible();
  await page.getByRole("slider", { name: "Salud, actual" }).focus();
  await page.keyboard.press("7");
  await page.getByRole("link", { name: "Guardar en mi cuenta" }).click();
  await expect(page.getByText("Tu rueda sigue en este dispositivo")).toBeVisible();
  await fillSignUp(page, email);

  await expect(page).toHaveURL("/ruedas");
  await expect(page.getByText("Tu cuenta espera aprobación")).toBeVisible();
  await page.getByRole("button", { name: "Guardar esta rueda" }).click();
  const saved = page.getByRole("region", { name: "Historial" }).getByRole("link");
  await expect(saved).toHaveCount(1);
  await expect(page.getByText("Tienes una rueda en este dispositivo")).toBeHidden();
  await expectAccessible(page);

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await signIn(adminPage, await createAccount(database, { isAdmin: true }));
  await adminPage.getByRole("link", { name: /^Admin/ }).click();
  const row = adminPage.getByRole("listitem").filter({ hasText: email });
  await expect(row).toBeVisible();
  await expect(adminPage).toHaveTitle(/^Administración/);
  await expectAccessible(adminPage);
  await row.getByRole("button", { name: "Aprobar" }).click();
  await expect(row).toBeHidden();
  await adminContext.close();

  await page.reload();
  await expect(page.getByText("Tu cuenta espera aprobación")).toBeHidden();
  await expect(saved).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Nueva rueda" })).toBeVisible();
});

test("un enlace del administrador activa la cuenta sin aprobación", async ({
  page,
  browser,
  database,
}) => {
  await signIn(page, await createAccount(database, { isAdmin: true }));
  await page.getByRole("link", { name: /^Admin/ }).click();
  await page.getByRole("link", { name: "Invitaciones" }).click();
  await page.getByRole("button", { name: "Generar enlace" }).click();
  const link = await page.getByLabel("Enlace de invitación").inputValue();
  await expect(page).toHaveTitle(/^Invitaciones/);
  await expectAccessible(page);

  const guest = await (await browser.newContext()).newPage();
  const email = newEmail();
  await guest.goto(link);
  await expectAccessible(guest);
  await guest.getByRole("link", { name: "Crear cuenta" }).click();
  await fillSignUp(guest, email);
  await guest.getByRole("button", { name: "Aceptar invitación" }).click();
  await expect(guest).toHaveURL("/ruedas");
  await expect(guest.getByText("Aún no tienes ruedas guardadas")).toBeVisible();
  await expect(guest.getByText("Tu cuenta espera aprobación")).toBeHidden();

  const late = await (await browser.newContext()).newPage();
  await late.goto(link);
  await expect(late.getByText("Esta invitación ya se usó.")).toBeVisible();
});

test("el administrador crea una cuenta activa y la persona elige su contraseña", async ({
  page,
  browser,
  database,
}) => {
  await signIn(page, await createAccount(database, { isAdmin: true }));
  await page.getByRole("link", { name: /^Admin/ }).click();
  await page.getByRole("link", { name: "Nueva cuenta" }).click();
  await expect(page).toHaveTitle(/^Nueva cuenta/);
  await expectAccessible(page);

  const email = newEmail();
  const nationalId = newNationalId();
  const fill = async (address: string, identity: string) => {
    await page.getByLabel("Nombres").fill("Eva");
    await page.getByLabel("Apellido materno").fill("Luna");
    await page.getByLabel("Carnet de identidad").fill(identity);
    await page.getByLabel("Correo").fill(address);
    await page.getByLabel("Rol").selectOption("Coach");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
  };
  await fill(email.toUpperCase(), `${nationalId} lp`);
  await expect(page.getByText("Revisa el carnet")).toBeVisible();
  await fill(email.toUpperCase(), ` ${nationalId}-1b`);
  await expect(page.getByRole("heading", { name: "Cuenta creada" })).toBeFocused();
  await expect(page.getByText("La cuenta de Eva Luna ya está activa.")).toBeVisible();
  await expectAccessible(page);
  const link = await page.getByLabel("Enlace para crear la contraseña").inputValue();

  await page.getByRole("button", { name: "Crear otra cuenta" }).click();
  await fill(email, newNationalId());
  await expect(page.getByText("Ya existe una cuenta con ese correo.")).toBeVisible();
  await fill(newEmail(), `${nationalId}-1B`);
  await expect(page.getByText("Ya existe una cuenta con ese carnet.")).toBeVisible();

  const person = await (await browser.newContext()).newPage();
  await person.goto(link);
  await expect(person.getByLabel("Correo")).toHaveValue(email);
  await expectAccessible(person);
  const token = new URL(link).searchParams.get("token");
  const refused = await person.request.post("/api/auth/reset-password", {
    data: { token, newPassword: PASSWORD },
  });
  expect((await refused.json()).code).toBe("PRIVACY_REQUIRED");

  await person.getByLabel("Contraseña nueva").fill(PASSWORD);
  await person.getByRole("checkbox", { name: /aviso de privacidad/ }).check();
  await person.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(person.getByText("Tu contraseña quedó guardada")).toBeVisible();
  await signIn(person, email);
  await expect(person).toHaveURL("/ruedas");
  await expect(person.getByText("Tu cuenta espera aprobación")).toBeHidden();
  await person.goto("/equipos");
  await expect(person.getByRole("button", { name: "Crear equipo" })).toBeVisible();

  const { rows } = await database.query(
    "select privacy_version from identity.users where email = $1",
    [email],
  );
  expect(rows).toEqual([{ privacy_version: "2026-12" }]);
});

test("un enlace del administrador cambia la contraseña olvidada y cierra las sesiones", async ({
  page,
  browser,
  database,
}) => {
  const email = await createAccount(database, { name: `Olvido ${newEmail().slice(0, 8)}` });
  await signIn(page, email);
  await expect(page).toHaveURL("/ruedas");

  const adminPage = await (await browser.newContext()).newPage();
  await signIn(adminPage, await createAccount(database, { isAdmin: true }));
  await expect(adminPage).toHaveURL("/ruedas");
  await adminPage.goto("/admin?estado=active");
  const row = adminPage.getByRole("listitem").filter({ hasText: email });
  const createLink = async () => {
    await row.getByRole("button", { name: /^Restablecer contraseña/ }).click();
    const dialog = adminPage.getByRole("dialog");
    const link = await dialog.getByLabel("Enlace para crear la contraseña").inputValue();
    await expectAccessible(adminPage);
    await dialog.getByRole("button", { name: "Listo" }).click();
    return link;
  };
  const replaced = await createLink();
  const link = await createLink();

  const other = await (await browser.newContext()).newPage();
  await other.goto(replaced);
  await expect(other.getByText("Este enlace ya no sirve")).toBeVisible();
  await other.goto(link);
  await expect(other.getByRole("checkbox")).toBeHidden();
  await other.getByLabel("Contraseña nueva").fill("otra frase distinta");
  await other.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(other.getByText("Tu contraseña quedó guardada")).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL("/ingresar");
  await signIn(page, email, PASSWORD);
  await expect(page.getByText("El correo o la contraseña no son correctos.")).toBeVisible();
  await signIn(page, email, "otra frase distinta");
  await expect(page).toHaveURL("/ruedas");

  await other.goto(link);
  await expect(other.getByText("Este enlace ya no sirve")).toBeVisible();
});

test("registrarse con un correo ocupado lo dice y no toca la cuenta", async ({ page, database }) => {
  const email = await createAccount(database);
  await page.goto("/registro");
  await fillSignUp(page, email);
  await expect(page.getByText("Ya existe una cuenta con ese correo.")).toBeVisible();
  await page.goto("/cuenta");
  await expect(page).toHaveURL("/ingresar");
});

test("el carnet no se repite, y corregirlo no choca con el propio", async ({ page, database }) => {
  const { rows } = await database.query(
    "select national_id from identity.users where email = $1",
    [await createAccount(database)],
  );
  await signIn(page, await createAccount(database));
  await expect(page).toHaveURL("/ruedas");
  await page.goto("/cuenta");
  const save = page.getByRole("button", { name: "Guardar cambios" });
  await page.getByLabel("Carnet de identidad").fill(rows[0].national_id);
  await save.click();
  await expect(page.getByText("Ya existe una cuenta con ese carnet.")).toBeVisible();
  const own = newNationalId();
  await page.getByLabel("Carnet de identidad").fill(own);
  await save.click();
  await expect(page.getByText("Datos guardados.")).toBeVisible();
  await page.getByLabel("Nombres").fill("Marta Inés");
  await save.click();
  await expect(page.getByText("Hola, Marta Inés")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Carnet de identidad")).toHaveValue(own);
});

test("quien olvidó la contraseña sabe a quién pedir el enlace", async ({ page }) => {
  await page.goto("/ingresar");
  await page.getByRole("link", { name: "Olvidé mi contraseña" }).click();
  await expect(page.getByText("Quien administra WHEEL OF LIFE puede darte un enlace")).toBeVisible();
});

test("editar los datos, exigir un apellido y cerrar sesión", async ({ page, database }) => {
  await signIn(page, await createAccount(database));
  await openAccountMenu(page);
  await page.getByRole("link", { name: "Mi cuenta" }).click();
  await page.getByLabel("Apellido paterno").fill("");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("alert").getByText("Escribe al menos un apellido.")).toBeVisible();
  await page.getByLabel("Nombres").fill("Marta Elena");
  await page.getByLabel("Apellido materno").fill("Choque");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Datos guardados.")).toBeVisible();
  await expect(page.getByText("Hola, Marta Elena")).toBeVisible();

  await openAccountMenu(page);
  await expect(page.getByText("Marta Elena Choque", { exact: true })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Cuenta de / })).toBeFocused();
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeHidden();
  await openAccountMenu(page);
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/cuenta");
  await expect(page).toHaveURL("/ingresar");
});

test("la administración no existe para el resto", async ({ page, database }) => {
  await signIn(page, await createAccount(database));
  await expect(page).toHaveURL("/ruedas");
  await expect(page.getByRole("button", { name: /^Cuenta de / })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Admin/ })).toBeHidden();
  for (const path of ["/admin", "/admin/invitaciones", "/admin/nueva"]) {
    await page.goto(path);
    await expect(page.getByText("No encontramos esta página")).toBeVisible();
  }
});

test("una cuenta suspendida solo ve el aviso", async ({ page, database }) => {
  await signIn(page, await createAccount(database, { status: "suspended" }));
  await expect(page.getByText("Tu cuenta está suspendida")).toBeVisible();
  await openAccountMenu(page);
  await page.getByRole("link", { name: "Mi cuenta" }).click();
  await expect(page.getByText("Hola, Marta")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mis datos" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Descargar mis datos" })).toBeVisible();
});

test("demasiados intentos de ingreso se frenan", async ({ page }) => {
  await page.goto("/ingresar");
  const attempt = () =>
    page.request.post("/api/auth/sign-in/email", {
      data: { email: "nadie@ejemplo.test", password: "incorrecta" },
    });
  for (let i = 0; i < 10; i++) expect((await attempt()).status()).toBe(401);
  await signIn(page, "nadie@ejemplo.test");
  await expect(page.getByText("Demasiados intentos")).toBeVisible();
});

for (const path of [
  "/registro",
  "/ingresar",
  "/recuperar",
  "/restablecer",
  "/privacidad",
  "/sin-conexion",
]) {
  test(`accesibilidad AA y sin desborde: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText("Cargando…")).toBeHidden();
    await expectAccessible(page);
  });
}
