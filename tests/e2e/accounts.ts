import { randomInt, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { Pool } from "pg";
import { localUrls } from "../../db/lib/local-urls";
import { DATABASE_PORT, MAIL_DIR } from "./settings";

export const PASSWORD = "una frase para probar";

export const test = base.extend<object, { database: Pool }>({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({
      "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
    });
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

export const newEmail = () => `${randomUUID()}@ejemplo.test`;

export async function mailLink(to: string, subject: string): Promise<string> {
  let link = "";
  await expect
    .poll(async () => {
      const names = await readdir(MAIL_DIR).catch(() => []);
      const mails = await Promise.all(
        names.map(async (name) => {
          try {
            return JSON.parse(await readFile(join(MAIL_DIR, name), "utf8"));
          } catch {
            return null;
          }
        }),
      );
      const mail = mails.filter((item) => item?.to === to && item.subject === subject).at(-1);
      link = /https?:\S+/.exec(mail?.text ?? "")?.[0] ?? "";
      return link;
    })
    .not.toBe("");
  return link;
}

export async function fillSignUp(page: Page, email: string, name = "Lucía") {
  await page.getByLabel("Nombres").fill(name);
  await page.getByLabel("Apellido materno").fill("Mamani");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeFocused();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

type Person = { status?: string; isAdmin?: boolean; role?: string; name?: string };

export async function createAccount(page: Page, database: Pool, options: Person = {}) {
  const email = newEmail();
  const response = await page.request.post("/api/auth/sign-up/email", {
    data: { name: options.name ?? "Marta", paternalSurname: "Flores", email, password: PASSWORD },
  });
  expect(response.ok()).toBe(true);
  await database.query("update identity.users set email_verified = true where email = $1", [email]);
  await database.query(
    `update app.profiles p set status = $2, is_admin = $3, role = $4
     from identity.users u where u.id = p.id and u.email = $1`,
    [email, options.status ?? "active", options.isAdmin ?? false, options.role ?? "member"],
  );
  return email;
}

export async function enter(page: Page, database: Pool, options: Person = {}) {
  const email = await createAccount(page, database, options);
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
