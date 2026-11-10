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
const MAX_MISSING = 1_000;
const ROOT = path.join(process.cwd(), "src");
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

    expect(missing.size).toBeLessThanOrEqual(MAX_MISSING);
  });
});
