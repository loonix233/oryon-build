import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("hashPassword", () => {
  it("nunca guarda la contraseña en claro", async () => {
    const hash = await hashPassword("secreto-largo");

    expect(hash).not.toContain("secreto-largo");
    expect(hash.startsWith("scrypt$")).toBe(true);
  });

  it("usa una sal distinta en cada hash", async () => {
    const [a, b] = await Promise.all([
      hashPassword("misma-contraseña"),
      hashPassword("misma-contraseña"),
    ]);

    expect(a).not.toBe(b);
  });

  it("acepta la contraseña correcta", async () => {
    const hash = await hashPassword("correcta-1234");

    await expect(verifyPassword("correcta-1234", hash)).resolves.toBe(true);
  });

  it("rechaza una contraseña distinta", async () => {
    const hash = await hashPassword("correcta-1234");

    await expect(verifyPassword("incorrecta-1234", hash)).resolves.toBe(false);
  });

  it("rechaza un hash con formato inválido sin lanzar", async () => {
    await expect(verifyPassword("lo-que-sea", "no-es-un-hash")).resolves.toBe(
      false,
    );
  });
});
