import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

const OUTBOX = resolve(process.cwd(), ".e2e-mail.jsonl");

function readVerificationLink(email: string): string | null {
  if (!existsSync(OUTBOX)) return null;

  const lines = readFileSync(OUTBOX, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines.reverse()) {
    try {
      const record = JSON.parse(line) as {
        to?: string;
        text?: string;
        html?: string;
      };
      if (record.to !== email) continue;

      const body = `${record.text ?? ""}\n${record.html ?? ""}`;
      const match = body.match(/\/verificar\?token=[A-Za-z0-9_%.-]+/);
      if (match) return match[0];
    } catch {
      // Una línea corrupta no debe romper la prueba.
    }
  }

  return null;
}

test("registro → verificación → laboratorio → guardar → backtest → desplegar dry", async ({
  page,
}) => {
  const stamp = Date.now();
  const email = `e2e-${stamp}@example.com`;
  const password = "Oryon-e2e-2026!";
  const strategyName = `E2E ${stamp}`;

  // El aviso de cookies es un modal que bloquea el formulario hasta elegir.
  // En E2E se deja una decisión guardada para probar el flujo de registro.
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "oryon-cookie-consent-v3",
      JSON.stringify({
        essential: true,
        ads: false,
        date: new Date().toISOString(),
      }),
    );
  });

  // 1. Registro
  await page.goto("/register");
  await page.locator('input[name="name"]').fill("E2E Playwright");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="confirm"]').fill(password);

  // El ojo de la contraseña alterna entre oculto y visible sin perder el texto.
  const passwordInput = page.locator('input[name="password"]');
  await page
    .getByRole("button", { name: "Mostrar contraseña" })
    .first()
    .click();
  await expect(passwordInput).toHaveAttribute("type", "text");
  await expect(passwordInput).toHaveValue(password);
  await page.getByRole("button", { name: "Ocultar contraseña" }).click();
  await expect(passwordInput).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page).toHaveURL(/\/cuenta\?verificar=1/);

  // 2. Verificación con el enlace real del buzón local
  await expect
    .poll(() => readVerificationLink(email), { timeout: 20_000 })
    .not.toBeNull();
  const verificationLink = readVerificationLink(email);
  expect(verificationLink).not.toBeNull();

  await page.goto(verificationLink!);
  await expect(page.getByText(/Correo verificado/i)).toBeVisible();

  // 3. Guardar la versión
  await page.goto("/lab");
  await page.getByTestId("lab-save-open").click();
  await page.getByTestId("lab-save-name").fill(strategyName);
  await page.getByTestId("lab-save-submit").click();
  await expect(page.getByTestId("lab-saved-link")).toBeVisible();

  // 4. Backtest sobre la versión guardada: debe quedar registrado
  await page.getByTestId("lab-run").click();
  await expect(page.getByText(/Rigor estadístico/i)).toBeVisible({
    timeout: 40_000,
  });
  await expect(page.getByTestId("lab-run-record")).toContainText(/registrada/i, {
    timeout: 40_000,
  });

  // 5. Abrir la ficha y desplegar en simulación (sin puente MT5)
  await page.getByTestId("lab-saved-link").click();
  await expect(page).toHaveURL(/\/strategies\/[^/]+$/);
  await page.getByTestId("deploy-open").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByTestId("deploy-submit").click();

  await expect(page).toHaveURL(/\/operar\/[^/]+$/, { timeout: 20_000 });
  await expect(
    page.getByRole("heading", { name: new RegExp("E2E", "i") }),
  ).toBeVisible();

  // 7. El despliegue existe y está en dry
  const response = await page.request.get("/api/live/deployments");
  expect(response.ok()).toBeTruthy();
  const payload = (await response.json()) as {
    deployments?: Array<{ mode?: string; symbol?: string }>;
  };

  expect(
    payload.deployments?.some(
      (deployment) => deployment.mode === "dry" && deployment.symbol === "BTCUSD",
    ),
  ).toBeTruthy();
});
