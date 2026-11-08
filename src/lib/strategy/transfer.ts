import { validateStrategy, type Strategy } from "@/lib/strategy/schema";

/**
 * Formato de intercambio de estrategias.
 *
 * El mismo JSON sirve para exportar desde la biblioteca, importar en el
 * laboratorio y descargar desde un enlace compartido. Acepta tanto el objeto
 * envuelto (`{ format, strategy }`) como una estrategia suelta, para que los
 * archivos antiguos o hechos a mano sigan funcionando.
 */
export const STRATEGY_EXPORT_FORMAT = "oryon.strategy";
export const STRATEGY_EXPORT_VERSION = 1;

export interface StrategyExportFile {
  format: typeof STRATEGY_EXPORT_FORMAT;
  formatVersion: typeof STRATEGY_EXPORT_VERSION;
  exportedAt: string;
  strategy: Strategy;
}

export function createStrategyExport(
  strategy: Strategy,
  now: Date = new Date(),
): StrategyExportFile {
  return {
    format: STRATEGY_EXPORT_FORMAT,
    formatVersion: STRATEGY_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    strategy,
  };
}

export type StrategyImportResult =
  | { ok: true; strategy: Strategy; formatVersion: number | null }
  | { ok: false; errors: string[] };

function unwrap(input: unknown): { value: unknown; formatVersion: number | null } {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const record = input as Record<string, unknown>;

    if (record.strategy !== undefined) {
      const version =
        typeof record.formatVersion === "number"
          ? record.formatVersion
          : typeof record.version === "number"
            ? record.version
            : null;
      return { value: record.strategy, formatVersion: version };
    }
  }

  return { value: input, formatVersion: null };
}

export function parseStrategyImport(input: unknown): StrategyImportResult {
  const { value, formatVersion } = unwrap(input);

  if (value === null || value === undefined) {
    return { ok: false, errors: ["El archivo está vacío."] };
  }

  const validation = validateStrategy(value);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors };
  }

  return { ok: true, strategy: validation.strategy, formatVersion };
}

/** Descarga un JSON en el navegador. Solo se llama desde componentes cliente. */
export function downloadStrategyJson(
  strategy: Strategy,
  filename?: string,
): void {
  const payload = createStrategyExport(strategy);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download =
    filename ??
    `${strategy.name.replace(/[^\w.-]+/g, "-").toLowerCase() || "estrategia"}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
