import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: { user: { findFirst: vi.fn() } },
}));

import { prisma } from "@/lib/db";
import { isOperatorUser, operatorEmails } from "@/lib/auth/operator";

const findFirst = vi.mocked(prisma.user.findFirst);

afterEach(() => {
  vi.unstubAllEnvs();
  findFirst.mockReset();
});

describe("operador de la instalación", () => {
  it("normaliza la lista de correos y quita duplicados", () => {
    vi.stubEnv("ORYON_ADMIN_EMAILS", "Jefe@Oryon.es, jefe@oryon.es");
    vi.stubEnv("ORYON_CONTACT_TO", "soporte@oryon.es");
    expect(operatorEmails()).toEqual(["jefe@oryon.es", "soporte@oryon.es"]);
  });

  it("reconoce al correo configurado sin preguntar a la base", async () => {
    vi.stubEnv("ORYON_ADMIN_EMAILS", "jefe@oryon.es");
    await expect(
      isOperatorUser({ id: "u2", email: "Jefe@Oryon.es" }),
    ).resolves.toBe(true);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("deja pasar a la cuenta más antigua cuando el correo no está en la lista", async () => {
    vi.stubEnv("ORYON_ADMIN_EMAILS", "otro@example.com");
    findFirst.mockResolvedValue({ id: "u1" } as never);

    await expect(isOperatorUser({ id: "u1", email: "a@b.es" })).resolves.toBe(
      true,
    );
    await expect(isOperatorUser({ id: "u9", email: "c@d.es" })).resolves.toBe(
      false,
    );
  });

  it("en la app de escritorio la única cuenta es el operador", async () => {
    vi.stubEnv("ORYON_SINGLE_USER", "true");
    vi.stubEnv("ORYON_ADMIN_EMAILS", "otro@example.com");
    await expect(
      isOperatorUser({ id: "u9", email: "local@oryon.local" }),
    ).resolves.toBe(true);
  });
});
