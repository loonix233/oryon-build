import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * El segundo paso del login ocurre antes de que exista cookie de sesión. Si el
 * proxy no lo deja pasar, el usuario recibe un 401 aunque el reto sea válido.
 */
describe("proxy de autenticación", () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), "src", "proxy.ts"),
    "utf8",
  );

  it("permite verificar el código 2FA sin sesión previa", () => {
    expect(source).toContain('"/api/auth/two-factor/verify"');
  });

  it("mantiene cerradas las rutas que sí exigen sesión", () => {
    expect(source).not.toContain('"/api/auth/two-factor/setup"');
    expect(source).not.toContain('"/api/auth/two-factor/disable"');
    expect(source).not.toContain('"/api/auth/two-factor/enable"');
  });
});
