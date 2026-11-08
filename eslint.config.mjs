import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // App de escritorio: el servidor compilado y los instaladores se generan
    // con `npm run desktop:build` / `desktop:package`.
    "desktop/app/**",
    "desktop/dist/**",
    // App Vite independiente (`npm run office:dev`). Tiene su propio build y
    // sus propias reglas de React/Three; no forma parte del lint de Next.
    "virtual-office/**",
    // Herramientas de traducción de un solo uso (no se versionan).
    "scripts/tmp-*",
  ]),
  {
    // El proceso principal de Electron es CommonJS por diseño.
    files: ["desktop/**/*.cjs"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
]);

export default eslintConfig;
