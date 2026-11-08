import { defineConfig, devices } from "@playwright/test";

/**
 * E2E contra una base SQLite aislada (`prisma/e2e.db`) y un servidor Next en
 * el puerto 3100. El script `scripts/e2e-server.mjs` borra la base, aplica las
 * migraciones, compila y arranca el servidor con el buzón de correo local.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  outputDir: "test-results",
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
