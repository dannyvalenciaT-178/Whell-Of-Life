import { defineConfig, devices } from "@playwright/test";
import { PORT } from "./tests/e2e/settings";

const isCI = Boolean(process.env.CI);
const channel = isCI ? undefined : "chrome";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "es-BO",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], channel } },
    { name: "movil", use: { ...devices["Pixel 7"], channel } },
  ],
  webServer: {
    command: "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/e2e/server.ts",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 60_000,
  },
});
