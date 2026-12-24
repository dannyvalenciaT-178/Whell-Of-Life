import { randomInt, randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, request, test as base, type Page } from "@playwright/test";
import { Pool } from "pg";
import { localUrls } from "../../db/lib/local-urls";
import { PRIVACY_VERSION } from "../../src/features/auth/privacy";
import { DATABASE_PORT, PORT } from "./settings";

export const PASSWORD = "una frase para probar";

const randomAddress = () => ({
  "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
});

export const test = base.extend<object, { database: Pool }>({
  extraHTTPHeaders: async ({}, provide) => {
    await provide(randomAddress());
  },
  database: [
    async ({}, provide) => {
      const pool = new Pool({ connectionString: localUrls(DATABASE_PORT).adminUrl, max: 2 });
      await provide(pool);
      await pool.end();
    },
    { scope: "worker" },
  ],
});

export const newNationalId = () => String(randomInt(10_000_000_000, 99_999_999_999));

export const newEmail = () => `${randomUUID()}@ejemplo.test`;

export async function fillSignUp(page: Page, email: string, name = "Lucía") {
  await page.getByLabel("Nombres").fill(name);
  await page.getByLabel("Apellido materno").fill("Mamani");
  await page.getByLabel("Carnet de identidad").fill(newNationalId());
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("checkbox", { name: /aviso de privacidad/ }).check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

export async function openAccountMenu(page: Page) {
  await page.getByRole("button", { name: /^Cuenta de / }).click();
}

type Person = { status?: string; isAdmin?: boolean; role?: string; name?: string };

export async function createAccount(database: Pool, options: Person = {}) {
  const email = newEmail();
  const visitor = await request.newContext({
    baseURL: `http://localhost:${PORT}`,
    extraHTTPHeaders: randomAddress(),
  });
  const response = await visitor.post("/api/auth/sign-up/email", {
    data: {
      name: options.name ?? "Marta",
      paternalSurname: "Flores",
      nationalId: newNationalId(),
      email,
      password: PASSWORD,
      privacyVersion: PRIVACY_VERSION,
    },
  });
  expect(response.ok()).toBe(true);
  await visitor.dispose();
  await database.query(
    `update app.profiles p set status = $2, is_admin = $3, role = $4
     from identity.users u where u.id = p.id and u.email = $1`,
    [email, options.status ?? "active", options.isAdmin ?? false, options.role ?? "member"],
  );
  return email;
}

export async function enter(page: Page, database: Pool, options: Person = {}) {
  const email = await createAccount(database, options);
  const response = await page.request.post("/api/auth/sign-in/email", {
    data: { email, password: PASSWORD },
  });
  expect(response.ok()).toBe(true);
  return email;
}

export async function expectAccessible(page: Page) {
  await expect(page).toHaveTitle(/\S/);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

export { expect };
