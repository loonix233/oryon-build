import { describe, expect, it } from "vitest";
import { errorFingerprint, redactMessage } from "@/lib/observability/error-store";

describe("registro propio de errores", () => {
  it("quita rutas y correos del mensaje", () => {
    const clean = redactMessage(
      "No se pudo leer C:\\Users\\Hugo\\AppData\\datos.db para persona@example.com",
    );
    expect(clean).toContain("<ruta>");
    expect(clean).toContain("<correo>");
    expect(clean).not.toContain("Hugo");
    expect(clean).not.toContain("persona@example.com");
  });

  it("se queda con la primera línea y recorta", () => {
    const clean = redactMessage(`${"x".repeat(500)}\nsegunda línea`);
    expect(clean.length).toBeLessThanOrEqual(400);
    expect(clean).not.toContain("segunda");
  });

  it("agrupa el mismo fallo en la misma huella", () => {
    const first = errorFingerprint({
      message: "Fallo al guardar",
      path: "/api/journal",
      method: "POST",
    });
    const second = errorFingerprint({
      message: "Fallo al guardar",
      path: "/api/journal",
      method: "POST",
    });
    const other = errorFingerprint({
      message: "Fallo al guardar",
      path: "/api/strategies",
      method: "POST",
    });
    expect(first).toBe(second);
    expect(first).not.toBe(other);
    expect(first).toMatch(/^[0-9a-f]{32}$/);
  });

  it("incluye el digest de Next cuando existe", () => {
    const without = errorFingerprint({ message: "Fallo" });
    const withDigest = errorFingerprint({ message: "Fallo", digest: "1234" });
    expect(without).not.toBe(withDigest);
  });
});
