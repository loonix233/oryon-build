import { describe, expect, it } from "vitest";
import { sqlIdentifier } from "@/lib/db-sql";

describe("identificadores SQL", () => {
  it("acepta tablas y columnas normales", () => {
    expect(sqlIdentifier("User")).toBe("User");
    expect(sqlIdentifier("StrategyShare_isPublic_publishedAt_idx")).toBe(
      "StrategyShare_isPublic_publishedAt_idx",
    );
  });

  it("rechaza comillas, espacios y subconsultas", () => {
    for (const bad of [
      'User"; DROP TABLE "User',
      "User'",
      "User Name",
      "",
      "1User",
      "User--",
      'User"',
    ]) {
      expect(() => sqlIdentifier(bad)).toThrow(/Identificador SQL/);
    }
  });
});
