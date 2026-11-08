import { describe, expect, it } from "vitest";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";

/**
 * Paridad de traducciones: toda clave que exista en cualquier idioma debe
 * existir en todos. Si se añade una cadena nueva y se traduce a un solo
 * idioma, este test falla y evita que la interfaz mezcle español e inglés.
 */
const LOCALES = Object.keys(DICTIONARIES) as Array<keyof typeof DICTIONARIES>;

const UNION = new Set<string>();
for (const locale of LOCALES) {
  for (const key of Object.keys(DICTIONARIES[locale])) UNION.add(key);
}

describe("paridad de i18n", () => {
  for (const locale of LOCALES) {
    it(`${locale} tiene todas las claves`, () => {
      const missing = [...UNION].filter(
        (key) => !(key in DICTIONARIES[locale]),
      );

      expect(missing).toEqual([]);
    });
  }

  it("ninguna traducción está vacía", () => {
    for (const locale of LOCALES) {
      for (const [key, value] of Object.entries(DICTIONARIES[locale])) {
        expect(value.trim().length, `${locale}: ${key}`).toBeGreaterThan(0);
      }
    }
  });
});
