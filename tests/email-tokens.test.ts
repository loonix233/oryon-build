import { describe, expect, it } from "vitest";
import { EMAIL_TOKEN_TTL_MS, hashEmailToken } from "@/lib/auth/email-tokens";

describe("hashEmailToken", () => {
  it("es determinista para el mismo token", () => {
    expect(hashEmailToken("abc")).toBe(hashEmailToken("abc"));
  });

  it("no guarda el token en claro", () => {
    const hash = hashEmailToken("token-secreto");

    expect(hash).not.toContain("token-secreto");
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("cambia por completo con un token distinto", () => {
    expect(hashEmailToken("uno")).not.toBe(hashEmailToken("dos"));
  });
});

describe("caducidad de los tokens", () => {
  it("la verificación dura 24 horas", () => {
    expect(EMAIL_TOKEN_TTL_MS.verify).toBe(24 * 60 * 60 * 1000);
  });

  it("la recuperación dura 1 hora", () => {
    expect(EMAIL_TOKEN_TTL_MS.reset).toBe(60 * 60 * 1000);
  });
});
