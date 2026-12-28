import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function openWheel(page: Page) {
  await page.goto("/rueda");
  await expect(page.locator("[data-ready=true]")).toBeVisible();
}

const sector = (page: Page, name: string, layer = "actual") =>
  page.getByRole("slider", { name: `${name}, ${layer}`, exact: true });

async function pointAt(page: Page, index: number, score: number) {
  const svg = page.getByRole("group", { name: "Rueda de la vida" });
  await svg.scrollIntoViewIfNeeded();
  const box = (await svg.boundingBox())!;
  const angle = ((index + 0.5) / 10) * Math.PI * 2;
  const radius = (score / 10) * 146 * (box.width / 400);
  return {
    x: box.x + box.width / 2 + radius * Math.sin(angle),
    y: box.y + box.height / 2 - radius * Math.cos(angle),
  };
}

test("sin cuenta: de la portada a una rueda completa solo con teclado", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Evaluar mi rueda" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/rueda");
  await expect(page.locator("[data-ready=true]")).toBeVisible();

  await sector(page, "Crecimiento personal").focus();
  for (const key of ["7", "8", "6", "5", "9", "4", "8", "3", "6", "7"]) {
    await page.keyboard.press(key);
    await page.keyboard.press("Tab");
  }
  await expect(page.getByText("10 de 10 áreas puntuadas")).toBeVisible();
  const reading = page.getByRole("region", { name: "Tu lectura" });
  await expect(reading).toContainText("Amigos");
  await expect(reading).toContainText("Contribución");
  await expect(reading).toContainText("6 puntos entre el área más baja (3) y la más alta (9).");
});

test("arrastrar mueve solo el sector inicial y no hace peticiones", async ({ page }) => {
  await openWheel(page);
  const start = await pointAt(page, 2, 3);
  const end = await pointAt(page, 2, 8);
  const elsewhere = await pointAt(page, 4, 5);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expect(sector(page, "Familia")).toHaveAttribute("aria-valuetext", "3 de 10");
  await page.mouse.move(end.x, end.y, { steps: 10 });
  await expect(sector(page, "Familia")).toHaveAttribute("aria-valuetext", "8 de 10");
  await page.mouse.move(elsewhere.x, elsewhere.y, { steps: 5 });
  await page.mouse.up();

  await expect(sector(page, "Familia")).toHaveAttribute("aria-valuetext", "5 de 10");
  await expect(sector(page, "Amigos")).toHaveAttribute("aria-valuetext", "Sin puntuar");
  await expect(
    page.getByRole("group", { name: "Puntaje actual de Familia" }).getByRole("radio", { name: "5" }),
  ).toBeChecked();
  await expect(page.getByText("Guardado en este dispositivo")).toBeVisible();
  expect(requests).toEqual([]);
});

test("con el dedo se puntúa sin desplazar la página", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Gesto táctil");
  await openWheel(page);
  const from = await pointAt(page, 5, 2);
  const to = await pointAt(page, 5, 9);
  const scroll = await page.evaluate(() => window.scrollY);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });

  await touch("touchStart", [from]);
  for (let i = 1; i <= 8; i++) {
    await touch("touchMove", [
      { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 },
    ]);
  }
  await touch("touchEnd", []);

  await expect(sector(page, "Recreación/Diversión")).toHaveAttribute("aria-valuetext", "9 de 10");
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
});

test("recargar justo después de puntuar no pierde nada", async ({ page }) => {
  await openWheel(page);
  await sector(page, "Salud").focus();
  await page.keyboard.press("6");
  await page.getByText("Meta", { exact: true }).first().click();
  await sector(page, "Salud", "meta").focus();
  await page.keyboard.press("9");
  await page.reload();
  await expect(sector(page, "Salud")).toHaveAttribute("aria-valuetext", "6 de 10");
  await expect(page.locator("[data-mark=goal]")).toHaveCount(1);
});

test("salir a la portada y volver conserva la rueda", async ({ page }) => {
  await openWheel(page);
  await sector(page, "Amor").focus();
  await page.keyboard.press("8");
  await page.getByRole("link", { name: "WHEEL OF LIFE" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Evaluar mi rueda" }).click();
  await expect(sector(page, "Amor")).toHaveAttribute("aria-valuetext", "8 de 10");
});

test("paso a paso recorre las áreas y termina en la lectura", async ({ page }) => {
  await openWheel(page);
  await page.getByRole("radio", { name: "Paso a paso" }).check();
  const panel = page.getByRole("region", { name: "Paso a paso" });
  for (let i = 1; i <= 10; i++) {
    await expect(panel.getByText(`Área ${i} de 10`)).toBeVisible();
    if (i > 1) await expect(panel.getByRole("heading")).toBeFocused();
    await panel.getByRole("radio", { name: String(i), exact: true }).first().check();
    await panel.getByRole("button", { name: i < 10 ? "Siguiente" : "Ver mi lectura" }).click();
  }
  await expect(page.getByRole("heading", { name: "Tu lectura" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Tu lectura" })).toBeInViewport();
});

test("empezar de nuevo pide confirmación", async ({ page }) => {
  await openWheel(page);
  await sector(page, "Finanzas").focus();
  await page.keyboard.press("4");
  const reset = page.getByRole("button", { name: "Empezar de nuevo" });
  await reset.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(sector(page, "Finanzas")).toHaveAttribute("aria-valuetext", "4 de 10");
  await reset.click();
  await page.getByRole("button", { name: "Borrar y empezar" }).click();
  await expect(page.getByText("0 de 10 áreas puntuadas")).toBeVisible();
  await expect(page.getByText("Guardado en este dispositivo")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-ready=true]")).toBeVisible();
  await expect(page.getByText("0 de 10 áreas puntuadas")).toBeVisible();
});

test("descarga la rueda como PNG", async ({ page }) => {
  await openWheel(page);
  await sector(page, "Salud").focus();
  await page.keyboard.press("6");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar imagen" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^rueda-de-la-vida-\d{4}-\d{2}-\d{2}\.png$/);
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1280]);
});

test("sin almacenamiento avisa y sigue funcionando", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("bloqueado", "SecurityError");
    };
  });
  await openWheel(page);
  await expect(page.getByText("No podemos guardar en este dispositivo").first()).toBeVisible();
  await sector(page, "Salud").focus();
  await page.keyboard.press("6");
  await expect(sector(page, "Salud")).toHaveAttribute("aria-valuetext", "6 de 10");
});

for (const [name, prepare] of [
  ["portada", (page: Page) => page.goto("/")],
  ["rueda libre", async (page: Page) => {
    await openWheel(page);
    await sector(page, "Salud").focus();
    await page.keyboard.press("6");
    await sector(page, "Amor").focus();
    await page.keyboard.press("2");
  }],
  ["paso a paso", async (page: Page) => {
    await openWheel(page);
    await page.getByRole("radio", { name: "Paso a paso" }).check();
  }],
] as const) {
  test(`accesibilidad AA y sin desborde: ${name}`, async ({ page }) => {
    await prepare(page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    await page.addStyleTag({ content: "* { letter-spacing: 0.04em !important; }" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test("desde el borde de la rueda se puede desplazar la página", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Gesto táctil");
  await openWheel(page);
  const from = await pointAt(page, 4, 11.1);
  const scroll = await page.evaluate(() => window.scrollY);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x, y: from.y - i * 20 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scroll);
  await expect(page.getByText("0 de 10 áreas puntuadas")).toBeVisible();
});
