import { describe, expect, it } from "vitest";
import { formatFrom } from "@/lib/email/mailer";

describe("remitente del correo", () => {
  it("conserva el nombre visible y usa la cuenta real", () => {
    expect(formatFrom("Oryon <otro@dominio.com>", "cuenta@gmail.com")).toBe(
      '"Oryon" <cuenta@gmail.com>',
    );
  });

  it("usa Oryon cuando el remitente configurado es solo una dirección", () => {
    expect(formatFrom("hola@dominio.com", "cuenta@gmail.com")).toBe(
      '"Oryon" <cuenta@gmail.com>',
    );
  });

  it("respeta un nombre propio sin comillas", () => {
    expect(formatFrom('"Hugo" <hola@dominio.com>', "cuenta@gmail.com")).toBe(
      '"Hugo" <cuenta@gmail.com>',
    );
  });

  it("devuelve lo configurado si no hay cuenta", () => {
    expect(formatFrom("Oryon <hola@dominio.com>", "")).toBe(
      "Oryon <hola@dominio.com>",
    );
  });
});
