import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dictionaryFor } from "@/lib/i18n/dictionaries";
import { CONTACT_MESSAGES } from "@/lib/i18n/messages/contact";

const TRANSLATED = ["en", "pt", "fr", "de", "it"] as const;

const FILES = [
  "src/app/contacto/page.tsx",
  "src/components/ContactForm.tsx",
];

/** Extrae las claves literales usadas con `t("...")` en los archivos. */
function usedKeys(): string[] {
  const keys = new Set<string>();

  for (const file of FILES) {
    const source = readFileSync(path.join(process.cwd(), file), "utf8");
    const patterns = [
      /t\(\s*"((?:[^"\\]|\\.)*)"/g,
      /\?\?\s*"((?:[^"\\]|\\.)*)"/g,
    ];

    for (const pattern of patterns) {
      let match: RegExpExecArray | null;

      while ((match = pattern.exec(source))) {
        keys.add(match[1].replace(/\\"/g, '"'));
      }
    }
  }

  return [...keys];
}

describe("traducciones de la página de contacto", () => {
  it("todos los idiomas tienen el mismo conjunto de claves", () => {
    const base = Object.keys(CONTACT_MESSAGES.en).sort();

    for (const locale of TRANSLATED) {
      expect(Object.keys(CONTACT_MESSAGES[locale]).sort()).toEqual(base);
    }
  });

  it("cada texto de la página y del formulario está traducido", () => {
    const keys = usedKeys();
    expect(keys.length).toBeGreaterThan(40);

    for (const locale of TRANSLATED) {
      const dictionary = dictionaryFor(locale);
      const missing = keys.filter((key) => !dictionary[key]);
      expect(missing, `${locale} sin traducir`).toEqual([]);
    }
  });
});
