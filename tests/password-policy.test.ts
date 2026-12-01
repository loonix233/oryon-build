import { describe, expect, it } from "vitest";
import {
  isStrongPassword,
  needsWeakAcceptance,
  passwordChecks,
  passwordError,
} from "@/lib/auth/password-policy";

describe("política de contraseñas", () => {
  it("detecta cada requisito por separado", () => {
    expect(passwordChecks("Abc12345")).toEqual({
      length: true,
      lower: true,
      upper: true,
      digit: true,
    });
    expect(passwordChecks("abcdefgh").upper).toBe(false);
    expect(passwordChecks("ABCDEFGH").lower).toBe(false);
    expect(passwordChecks("Abcdefgh").digit).toBe(false);
    expect(passwordChecks("Ab1").length).toBe(false);
    expect(passwordChecks("Ñandú123").lower).toBe(true);
    expect(passwordChecks("Ñandú123").upper).toBe(true);
  });

  it("solo es fuerte si cumple los cuatro requisitos", () => {
    expect(isStrongPassword("Abc12345")).toBe(true);
    expect(isStrongPassword("abc12345")).toBe(false);
    expect(isStrongPassword("ABC12345")).toBe(false);
    expect(isStrongPassword("Abcdefgh")).toBe(false);
    expect(isStrongPassword("Abc1234")).toBe(false);
    expect(isStrongPassword("")).toBe(false);
  });

  it("una contraseña débil exige aceptar el riesgo", () => {
    expect(passwordError("abc12345")).toContain("La contraseña es débil");
    expect(passwordError("abc12345", { acceptWeak: true })).toBeNull();
    expect(passwordError("Ab1")).toContain("La contraseña es débil");
    expect(passwordError("Ab1", { acceptWeak: true })).toBeNull();
    expect(passwordError("12345678")).toContain("La contraseña es débil");
    expect(passwordError("12345678", { acceptWeak: true })).toBeNull();
    expect(passwordError("Abc12345", { acceptWeak: true })).toBeNull();
  });

  it("nunca acepta una contraseña vacía ni una demasiado larga", () => {
    expect(passwordError("")).toBe("Escribe una contraseña.");
    expect(passwordError("", { acceptWeak: true })).toBe(
      "Escribe una contraseña.",
    );
    expect(passwordError(undefined)).toBe("Escribe una contraseña.");
    expect(passwordError("A".repeat(201), { acceptWeak: true })).toBe(
      "La contraseña es demasiado larga.",
    );
  });

  it("pide la casilla con cualquier contraseña no fuerte", () => {
    expect(needsWeakAcceptance("")).toBe(false);
    expect(needsWeakAcceptance("Ab1")).toBe(true);
    expect(needsWeakAcceptance("abc12345")).toBe(true);
    expect(needsWeakAcceptance("Abc12345")).toBe(false);
  });
});
