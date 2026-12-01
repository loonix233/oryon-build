import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: { $queryRaw: vi.fn() },
}));

import { prisma } from "@/lib/db";
import { normalizeUsername, usernameTaken } from "@/lib/auth/username";

const queryRaw = vi.mocked(prisma.$queryRaw as unknown as (...args: unknown[]) => unknown);

afterEach(() => {
  queryRaw.mockReset();
});

describe("nombre de usuario", () => {
  it("recorta extremos y espacios dobles", () => {
    expect(normalizeUsername("  Carlos   Pérez ")).toBe("Carlos Pérez");
  });

  it("limita a 80 caracteres", () => {
    expect(normalizeUsername("a".repeat(120))?.length).toBe(80);
  });

  it("sin texto no hay nombre", () => {
    expect(normalizeUsername("   ")).toBeNull();
    expect(normalizeUsername(null)).toBeNull();
    expect(normalizeUsername(42)).toBeNull();
  });

  it("compara sin distinguir mayúsculas y deja fuera al propio usuario", async () => {
    (queryRaw as unknown as { mockResolvedValueOnce: (value: unknown) => void }).mockResolvedValueOnce([
      { id: "u1" },
    ]);

    await expect(usernameTaken("carlos", "u9")).resolves.toBe(true);

    const call = (queryRaw as unknown as { mock: { calls: unknown[][] } }).mock
      .calls[0];
    const sql = (call[0] as TemplateStringsArray).join("?");
    expect(sql).toContain('lower("name") = lower(?)');
    expect(call.slice(1)).toEqual(["carlos", "u9"]);
  });

  it("no encuentra el nombre si la consulta no devuelve filas", async () => {
    (queryRaw as unknown as { mockResolvedValueOnce: (value: unknown) => void }).mockResolvedValueOnce([]);
    await expect(usernameTaken("Carlos")).resolves.toBe(false);
  });
});
