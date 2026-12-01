const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.STORE_BASE_URL || "http://127.0.0.1:3100";
const OUT = path.join(process.cwd(), "store", "assets", "screenshots");

async function register() {
  const stamp = Date.now().toString(36);
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({
      email: `store-${stamp}@oryon.test`,
      password: `Tmp-${stamp}-Xk9!`,
      name: "Oryon",
    }),
  });
  if (!res.ok) return null;
  const cookies = res.headers.getSetCookie?.() ?? [];
  const pair = cookies.map((c) => c.split(";")[0]).find((c) => c.startsWith("oryon_session="));
  return pair ? pair.split("=")[1] : null;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const token = await register();
  console.log("sesión:", token ? "ok" : "sin sesión");

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    locale: "es-ES",
  });
  if (token) {
    await context.addCookies([
      { name: "oryon_session", value: token, domain: "127.0.0.1", path: "/" },
    ]);
  }

  const page = await context.newPage();
  const pages = [
    ["/precios", "1-precios.png"],
    ["/lab", "2-laboratorio.png"],
    ["/biblioteca", "3-biblioteca.png"],
    ["/dashboard", "4-dashboard.png"],
    ["/diario", "5-diario.png"],
  ];

  for (const [url, file] of pages) {
    try {
      await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 30000 });
      // El aviso de cookies tapa la primera captura. Se acepta antes de
      // disparar la foto; solo aparece una vez por contexto.
      const accept = page.getByRole("button", { name: /^Entendido$/i });
      if (await accept.count()) {
        await accept.first().click().catch(() => undefined);
        await page.waitForTimeout(400);
      }
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUT, file) });
      console.log("captura:", file);
    } catch (error) {
      console.log("fallo:", url, error.message);
    }
  }

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
