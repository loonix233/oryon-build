import { describe, expect, it } from "vitest";
import {
  hashSecret,
  isPairingCode,
  newPairingCode,
  newRunnerToken,
  normalizePairingCode,
} from "@/lib/runner/pairing";

describe("emparejamiento del PC", () => {
  it("genera códigos de 8 caracteres con guion", () => {
    const code = newPairingCode();
    expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(isPairingCode(code)).toBe(true);
  });

  it("acepta el código con guiones, espacios o minúsculas", () => {
    expect(normalizePairingCode("abcd-efgh")).toBe("ABCDEFGH");
    expect(normalizePairingCode(" ABCD EFGH ")).toBe("ABCDEFGH");
    expect(isPairingCode("abcd efgh")).toBe(true);
  });

  it("rechaza códigos incompletos", () => {
    expect(isPairingCode("ABCD")).toBe(false);
    expect(isPairingCode("")).toBe(false);
  });

  it("el hash es estable y no deja ver el secreto", () => {
    const token = newRunnerToken();
    expect(token).toHaveLength(64);
    expect(hashSecret(token)).toBe(hashSecret(token));
    expect(hashSecret(token)).not.toContain(token);
    expect(hashSecret(token)).toHaveLength(64);
  });

  it("dos tokens distintos no comparten hash", () => {
    expect(hashSecret(newRunnerToken())).not.toBe(hashSecret(newRunnerToken()));
  });
});
