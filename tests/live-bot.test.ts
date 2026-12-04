import { describe, expect, it } from "vitest";
import { botNameFor, pickPilotDeployment } from "@/lib/live/bot";

describe("pilotos", () => {
  it("el nombre del piloto se deriva de la estrategia y cabe en 80 caracteres", () => {
    expect(botNameFor("Cruce EMA 20/50")).toBe("Piloto · Cruce EMA 20/50");
    expect(botNameFor("x".repeat(200)).length).toBe(80);
  });

  it("reutiliza un despliegue del mismo piloto", () => {
    const rows = [
      { id: "a", symbol: "XAUUSD", botName: "Piloto · A" },
      { id: "b", symbol: "XAUUSD", botName: "Piloto · B" },
    ];
    expect(pickPilotDeployment(rows, "XAUUSD", "Piloto · A")?.id).toBe("a");
  });

  it("no adopta un despliegue suelto aunque sea del mismo símbolo", () => {
    const rows = [
      { id: "suelto", symbol: "XAUUSD", botName: "" },
      { id: "otro", symbol: "XAUUSD", botName: "Piloto · B" },
    ];
    expect(pickPilotDeployment(rows, "XAUUSD", "Piloto · A")).toBeUndefined();
  });
});
