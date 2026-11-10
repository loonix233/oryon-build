import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";

/**
 * Cobertura de i18n: detecta cadenas usadas con `t("...")` que no existen en
 * ningún diccionario y caen al español. No exige el 100% todavía: muchas
 * páginas de documentación y contenido SEO están en español a propósito.
 * El límite evita que la deuda aumente sin control; bájalo al traducir.
 */
const MAX_MISSING = 0;
const ROOT = path.join(process.cwd(), "src");
// Pantallas que ya deben estar completas en los cinco idiomas. Si se añade una
// cadena nueva aquí, tradúcela antes de tocar el límite global.
const PRIORITY_FILES = [
  "components/StrategyLab.tsx",
  "app/dashboard",
  "components/dashboard",
  "app/operar",
  "app/monitor",
  "components/Monitor",
  "app/diario",
  "components/JournalForm.tsx",
  "components/DeleteJournalEntryButton.tsx",
  "app/cuenta",
  "components/DesktopPanel.tsx",
  "components/AccountPanel.tsx",
  "components/PreferencesPanel.tsx",
  "components/NotificationSettingsPanel.tsx",
  "components/PwaInstallCard.tsx",
  "app/precios",
  "components/CheckoutButton.tsx",
  "components/BillingPortalButton.tsx",
  "components/WaitlistForm.tsx",
  "app/cartera",
  "components/PortfolioLab.tsx",
  "app/copy",
  "components/CopyRiskPanel.tsx",
  "app/integraciones",
  "components/IntegrationManager.tsx",
  "app/ejecucion",
  "app/biblioteca",
  "components/PublicLibraryPanel.tsx",
  "app/confianza",
  "app/seguridad",
  "app/descargar",
  "app/estado",
  "app/riesgo",
  "components/OnboardingWizard.tsx",
  "components/RiskStopButton.tsx",
  "components/PublicProfilePanel.tsx",
  "app/u",
  "app/docs",
  "app/aprender",
  "app/comparativas",
  "components/seo/ArticlePage.tsx",
  "app/glosario",
  "app/blog",
];
const UNION = new Set<string>();
for (const dictionary of Object.values(DICTIONARIES)) {
  for (const key of Object.keys(dictionary)) UNION.add(key);
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

describe("cobertura de i18n", () => {
  it("no aumenta el número de cadenas sin traducir", () => {
    const missing = new Set<string>();
    for (const file of walk(ROOT)) {
      if (file.includes(`${path.sep}lib${path.sep}i18n${path.sep}`)) continue;
      // Legal: español vinculante + resumen inglés; no se traduce a máquina.
      if (file.includes(`${path.sep}app${path.sep}legal${path.sep}`)) continue;
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/\bt\(\s*["']([^"'\\]+)["']/g)) {
        if (!UNION.has(match[1])) missing.add(match[1]);
      }
    }

    expect(
      missing.size,
      `Hay ${missing.size} cadenas sin traducir; el límite es ${MAX_MISSING}.`,
    ).toBeLessThanOrEqual(MAX_MISSING);
  });

  it("las pantallas prioritarias están completas", () => {
    const missing = new Set<string>();
    for (const file of walk(ROOT)) {
      const relative = path.relative(ROOT, file).replaceAll(path.sep, "/");
      if (!PRIORITY_FILES.some((prefix) => relative === prefix || relative.startsWith(`${prefix}/`))) {
        continue;
      }
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/\bt\(\s*["']([^"'\\]+)["']/g)) {
        if (!UNION.has(match[1])) missing.add(match[1]);
      }
    }

    expect([...missing]).toEqual([]);
  });
});
