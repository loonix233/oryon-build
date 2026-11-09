export const INTEGRATION_KINDS = [
  "tradingview",
  "binance",
  "bybit",
  "ctrader",
] as const;

export type IntegrationKind = (typeof INTEGRATION_KINDS)[number];

export interface IntegrationView {
  id: string;
  kind: IntegrationKind;
  label: string;
  enabled: boolean;
  status: string;
  lastError: string;
  lastCheckedAt: string | null;
  lastEventAt: string | null;
  eventCount: number;
  /** Configuración no secreta (sin API keys ni secretos). */
  config: Record<string, unknown>;
}

export function isIntegrationKind(value: unknown): value is IntegrationKind {
  return (
    typeof value === "string" &&
    (INTEGRATION_KINDS as readonly string[]).includes(value)
  );
}
