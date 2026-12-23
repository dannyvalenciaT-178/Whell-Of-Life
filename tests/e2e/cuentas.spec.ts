import {
  createAccount,
  expect,
  expectAccessible,
  fillSignUp,
  mailLink,
  newEmail,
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

  await page.goto(await mailLink(email, "Confirma tu correo"));
  await expect(page).toHaveURL("/ruedas");
  await expect(page.getByText("Tu cuenta espera aprobación")).toBeVisible();
  await page.getByRole("button", { name: "Guardar esta rueda" }).click();
  const saved = page.getByRole("region", { name: "Historial" }).getByRole("link");
  await expect(saved).toHaveCount(1);
  await expect(page.getByText("Tienes una rueda en este dispositivo")).toBeHidden();
  await expectAccessible(page);

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await signIn(adminPage, await createAccount(adminPage, database, { isAdmin: true }));
  await adminPage.getByRole("link", { name: "Cuenta", exact: true }).click();
  await adminPage.getByRole("link", { name: "Administrar cuentas" }).click();
  const row = adminPage.getByRole("listitem").filter({ hasText: email });
  await expect(row).toBeVisible();
  await expect(adminPage).toHaveTitle(/^Administración/);
  await expectAccessible(adminPage);
  await row.getByRole("button", { name: "Aprobar" }).click();
  await expect(row).toBeHidden();
  await adminContext.close();

  await mailLink(email, "Tu cuenta está activa");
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
  await signIn(page, await createAccount(page, database, { isAdmin: true }));
  await page.getByRole("link", { name: "Cuenta", exact: true }).click();
  await page.getByRole("link", { name: "Administrar cuentas" }).click();
  await page.getByRole("link", { name: "Invitaciones" }).click();
  await page.getByRole("button", { name: "Crear enlace" }).click();
  const link = await page.getByLabel("Enlace de invitación").inputValue();
  await expect(page).toHaveTitle(/^Invitaciones/);
  await expectAccessible(page);

  const guest = await (await browser.newContext()).newPage();
  const email = newEmail();
  await guest.goto(link);
  await expectAccessible(guest);
  await guest.getByRole("link", { name: "Crear cuenta" }).click();
  await fillSignUp(guest, email);
  await guest.goto(await mailLink(email, "Confirma tu correo"));
  await guest.getByRole("button", { name: "Aceptar invitación" }).click();
  await expect(guest).toHaveURL("/ruedas");
  await expect(guest.getByText("Aún no tienes ruedas guardadas")).toBeVisible();
  await expect(guest.getByText("Tu cuenta espera aprobación")).toBeHidden();

  const late = await (await browser.newContext()).newPage();
  await late.goto(link);
  await expect(late.getByText("Esta invitación ya se usó.")).toBeVisible();
});

test("recuperar la contraseña cierra las sesiones y cambia el acceso", async ({
  page,
  browser,
  database,
}) => {
  const email = await createAccount(page, database);
  await signIn(page, email);
  await expect(page).toHaveURL("/ruedas");

  const other = await (await browser.newContext()).newPage();
  await other.goto("/recuperar");
  await other.getByLabel("Correo").fill(email);
  await other.getByRole("button", { name: "Enviar enlace" }).click();
  const link = await mailLink(email, "Crea una contraseña nueva");
  await other.goto(link);
  await other.getByLabel("Contraseña nueva").fill("otra frase distinta");
  await other.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(other.getByText("Tu contraseña cambió")).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL("/ingresar");
  await signIn(page, email, PASSWORD);
  await expect(page.getByText("El correo o la contraseña no son correctos.")).toBeVisible();
  await signIn(page, email, "otra frase distinta");
  await expect(page).toHaveURL("/ruedas");

  await other.goto(link);
  await expect(other.getByText("Este enlace ya no sirve")).toBeVisible();
});

test("registrarse con un correo ajeno no revela que existe", async ({ page, database }) => {
  const email = await createAccount(page, database);
  await page.goto("/registro");
  await fillSignUp(page, email);
  await mailLink(email, "Ya tienes una cuenta");
});

test("sin confirmar el correo no se entra", async ({ page }) => {
  const email = newEmail();
  await page.goto("/registro");
  await fillSignUp(page, email);
  await signIn(page, email);
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();
  await page.goto("/cuenta");
  await expect(page).toHaveURL("/ingresar");
});

test("un enlace de confirmación dañado lo explica", async ({ page }) => {
  await page.goto("/api/auth/verify-email?token=malo&callbackURL=%2Fruedas");
  await expect(page.getByText("Ese enlace no es válido o caducó")).toBeVisible();
});

test("editar los datos, exigir un apellido y cerrar sesión", async ({ page, database }) => {
  await signIn(page, await createAccount(page, database));
  await page.getByRole("link", { name: "Cuenta", exact: true }).click();
  await page.getByLabel("Apellido paterno").fill("");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("alert").getByText("Escribe al menos un apellido.")).toBeVisible();
  await page.getByLabel("Nombres").fill("Marta Elena");
  await page.getByLabel("Apellido materno").fill("Choque");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Datos guardados.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Hola, Marta Elena")).toBeVisible();

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/cuenta");
  await expect(page).toHaveURL("/ingresar");
});

test("la administración no existe para el resto", async ({ page, database }) => {
  await signIn(page, await createAccount(page, database));
  await expect(page).toHaveURL("/ruedas");
  for (const path of ["/admin", "/admin/invitaciones"]) {
    await page.goto(path);
    await expect(page.getByText("No encontramos esta página")).toBeVisible();
  }
});

test("una cuenta suspendida solo ve el aviso", async ({ page, database }) => {
  await signIn(page, await createAccount(page, database, { status: "suspended" }));
  await expect(page.getByText("Tu cuenta está suspendida")).toBeVisible();
  await page.getByRole("link", { name: "Cuenta", exact: true }).click();
  await expect(page.getByText("Hola, Marta")).toBeVisible();
  await expect(page.getByText("Mis datos")).toBeHidden();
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

for (const path of ["/registro", "/ingresar", "/recuperar", "/restablecer"]) {
  test(`accesibilidad AA y sin desborde: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText("Cargando…")).toBeHidden();
    await expectAccessible(page);
  });
}
