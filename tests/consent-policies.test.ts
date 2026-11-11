import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LOCALES } from "@/lib/i18n/config";
import {
  CONSENT_POLICIES,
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

  it("está traducido a los cinco idiomas de la interfaz", () => {
    for (const { code: locale } of LOCALES) {
      const docs = CONSENT_POLICIES[locale];
      expect(docs, locale).toHaveLength(2);
      expect(docs[0].sections.length, `${locale} cookies`).toBe(
        COOKIE_POLICY.sections.length,
      );
      expect(docs[1].sections.length, `${locale} privacidad`).toBe(
        PRIVACY_POLICY.sections.length,
      );
      for (const doc of docs) {
        expect(doc.title.trim().length, locale).toBeGreaterThan(0);
        expect(doc.intro.trim().length, locale).toBeGreaterThan(0);
        for (const section of doc.sections) {
          const content =
            (section.paragraphs ?? []).length +
            (section.bullets ?? []).length +
            (section.table ?? []).length;
          expect(content, `${locale} ${section.title}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("no deja las traducciones en español", () => {
    for (const { code: locale } of LOCALES) {
      if (locale === "es") continue;
      const [cookies, privacy] = CONSENT_POLICIES[locale];
      expect(cookies.intro, locale).not.toBe(COOKIE_POLICY.intro);
      expect(privacy.intro, locale).not.toBe(PRIVACY_POLICY.intro);
      expect(
        cookies.sections.map((section) => section.title).join("|"),
        locale,
      ).not.toBe(COOKIE_POLICY.sections.map((section) => section.title).join("|"));
      expect(
        privacy.sections[0].paragraphs?.join(" ") ?? "",
        locale,
      ).not.toBe(PRIVACY_POLICY.sections[0].paragraphs?.join(" ") ?? "");
    }
  });
});
