import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  consumeRecoveryCode,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashRecoveryCode,
  normalizeRecoveryCode,
  twoFactorUri,
  verifyTotpCode,
} from "@/lib/auth/totp";

const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("TOTP", () => {
  it("codifica y decodifica base32 sin perder bytes", () => {
    const raw = Buffer.from("12345678901234567890", "ascii");
    expect(base32Encode(raw)).toBe(RFC_SECRET);
    expect(base32Decode(RFC_SECRET)?.toString("ascii")).toBe(
      "12345678901234567890",
    );
  });

  it("genera los vectores oficiales de la RFC 6238", () => {
    expect(generateTotpCode(RFC_SECRET, 59_000)).toBe("287082");
    expect(generateTotpCode(RFC_SECRET, 1_111_111_109_000)).toBe("081804");
    expect(generateTotpCode(RFC_SECRET, 1_111_111_111_000)).toBe("050471");
    expect(generateTotpCode(RFC_SECRET, 1_234_567_890_000)).toBe("005924");
    expect(generateTotpCode(RFC_SECRET, 2_000_000_000_000)).toBe("279037");
  });

  it("tolera un paso de desfase de reloj y rechaza códigos antiguos", () => {
    const at = 1_700_000_000_000;
    const code = generateTotpCode(RFC_SECRET, at);
    expect(code).toBeTruthy();

    expect(verifyTotpCode(RFC_SECRET, code, at + 15_000)).toBe(true);
    expect(verifyTotpCode(RFC_SECRET, code, at - 15_000)).toBe(true);
    expect(verifyTotpCode(RFC_SECRET, code, at + 120_000)).toBe(false);
    expect(verifyTotpCode(RFC_SECRET, "000000", at)).toBe(false);
    expect(verifyTotpCode(RFC_SECRET, "abcdef", at)).toBe(false);
  });

  it("genera secretos nuevos y válidos", () => {
    const first = generateTotpSecret();
    const second = generateTotpSecret();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(32);
    expect(base32Decode(first)?.length).toBe(20);
  });

  it("construye un enlace otpauth con el correo y el emisor", () => {
    const uri = twoFactorUri(RFC_SECRET, "ana@example.com");
    expect(uri).toMatch(/^otpauth:\/\/totp\//);
    expect(uri).toContain("secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(uri).toContain("issuer=Oryon");
    expect(uri).toContain("period=30");
    expect(decodeURIComponent(uri)).toContain("Oryon:ana@example.com");
  });
});

describe("códigos de recuperación", () => {
  it("genera diez códigos distintos y con formato legible", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    }
  });

  it("consume un código y devuelve los restantes", () => {
    const codes = generateRecoveryCodes(3);
    const stored = codes.map(hashRecoveryCode).join(",");

    const remaining = consumeRecoveryCode(stored, codes[1].toLowerCase());
    expect(remaining).not.toBeNull();
    expect(remaining).toHaveLength(2);
    expect(remaining).not.toContain(hashRecoveryCode(codes[1]));

    // El mismo código ya no sirve.
    expect(consumeRecoveryCode(remaining!.join(","), codes[1])).toBeNull();
  });

  it("acepta el código con o sin guion y espacios", () => {
    const [code] = generateRecoveryCodes(1);
    const stored = hashRecoveryCode(code);
    expect(consumeRecoveryCode(stored, ` ${code.replace("-", " ")} `)).toEqual(
      [],
    );
    expect(normalizeRecoveryCode(code)).toHaveLength(8);
  });

  it("rechaza códigos que no existen", () => {
    const stored = generateRecoveryCodes(2).map(hashRecoveryCode).join(",");
    expect(consumeRecoveryCode(stored, "AAAA-BBBB")).toBeNull();
    expect(consumeRecoveryCode(stored, "")).toBeNull();
  });
});
