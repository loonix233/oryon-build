import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  COOKIE_POLICY,
  PRIVACY_POLICY,
} from "@/lib/legal/consent-policies";

/**
 * El aviso de cookies muestra una copia en texto plano de las políticas. Estas
 * pruebas evitan que la copia y las páginas legales se separen con el tiempo.
 */

function legalSectionTitles(file: string): string[] {
  const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  return [...source.matchAll(/<LegalSection title="([^"]+)"/g)].map(
    (match) => match[1],
  );
}

describe("políticas del aviso de cookies", () => {
  it("la política de cookies coincide con /legal/cookies", () => {
    expect(COOKIE_POLICY.sections.map((section) => section.title)).toEqual(
      legalSectionTitles("src/app/legal/cookies/page.tsx"),
    );
  });

  it("la política de privacidad coincide con /legal/privacidad", () => {
    expect(PRIVACY_POLICY.sections.map((section) => section.title)).toEqual(
      legalSectionTitles("src/app/legal/privacidad/page.tsx"),
    );
  });

  it("incluye la tabla de cookies y el sistema de sesión", () => {
    const table = COOKIE_POLICY.sections.find((section) => section.table)?.table;
    expect(table?.map((row) => row.name)).toContain("oryon_session");
    expect(table?.map((row) => row.name)).toContain("oryon_locale");
  });

  it("incluye el contacto de privacidad actual", () => {
    const text = PRIVACY_POLICY.sections
      .flatMap((section) => [
        ...(section.paragraphs ?? []),
        ...(section.bullets ?? []),
      ])
      .join(" ");
    expect(text).toContain("oryon.help@outlook.com");
  });
});
