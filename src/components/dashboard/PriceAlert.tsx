"use client";

import { useEffect, useState } from "react";
import {
  getAlerts,
  createAlert,
  updateAlert,
  deleteAlert,
  clearTriggeredAlerts,
  subscribeToAlerts,
  type PriceAlert,
  type AlertCondition,
} from "@/lib/dashboard/alerts";
import { formatPrice } from "@/lib/format";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

const CONDITION_TYPES: Array<{ value: AlertCondition["type"]; label: string; description: string }> = [
  { value: "price_above", label: "Precio ≥", description: "El precio supera un nivel" },
  { value: "price_below", label: "Precio ≤", description: "El precio cae bajo un nivel" },
  { value: "change_pct_above", label: "Cambio 24h ≥", description: "Subida porcentual supera %" },
  { value: "change_pct_below", label: "Cambio 24h ≤", description: "Bajada porcentual supera %" },
];

const CRYPTO_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT"] as const;
const FOREX_SYMBOLS = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "XAUUSD", "NAS100"] as const;

export function PriceAlerts() {
  const t = useT();
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<{
    symbol: string;
    market: "crypto" | "forex";
    conditionType: AlertCondition["type"];
    level: string;
    message: string;
    once: boolean;
  }>({
    symbol: "",
    market: "crypto",
    conditionType: "price_above",
    level: "",
    message: "",
    once: true,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde localStorage
    setAlerts(getAlerts());

    const unsubscribe = subscribeToAlerts((triggeredAlert, tick) => {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification(`Alerta: ${triggeredAlert.symbol}`, {
          body:
            triggeredAlert.message ||
            `${triggeredAlert.symbol}: ${formatPrice(tick.last ?? tick.bid ?? 0)}`,
          icon: "/favicon.ico",
        });
      }
      setAlerts(getAlerts());
    });

    return unsubscribe;
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const level = parseFloat(formData.level);
    if (isNaN(level)) {
      setError(t("Nivel inválido"));
      return;
    }

    const condition: AlertCondition = {
      type: formData.conditionType,
      level,
    };

    createAlert(formData.symbol, formData.market, condition, {
      message: formData.message || undefined,
      once: formData.once,
    });

    setAlerts(getAlerts());
    setShowForm(false);
    setFormData({ symbol: "", market: "crypto", conditionType: "price_above", level: "", message: "", once: true });
    setError(null);
  };

  const handleToggle = (alert: PriceAlert) => {
    updateAlert(alert.id, { isActive: !alert.isActive });
    setAlerts(getAlerts());
  };

  const handleDelete = (id: string) => {
    deleteAlert(id);
    setAlerts(getAlerts());
  };

  const handleClearTriggered = () => {
    clearTriggeredAlerts();
    setAlerts(getAlerts());
  };

  const requestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      await Notification.requestPermission();
    }
  };

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface flex flex-col h-full">
      <header className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Alertas de precio")}
          </h3>
          <span className="font-mono text-[10px] text-muted/60">
            {alerts.filter((a) => a.isActive).length} {t("activas")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={requestNotificationPermission}
            className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink"
            title={t("Activar notificaciones")}
          >
            🔔
          </button>
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink hover:border-accent"
          >
            {showForm ? t("Cancelar") : t("Nueva alerta")}
          </button>
        </div>
      </header>

      {showForm && (
        <form onSubmit={handleSubmit} className="px-4 pb-3 border-b border-line/70 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select
              value={formData.market}
              onChange={(e) => setFormData({ ...formData, market: e.target.value as "crypto" | "forex", symbol: "" })}
              className="field-sm bg-surface border-line text-ink"
            >
              <option value="crypto">{t("Cripto")}</option>
              <option value="forex">{t("Forex")}</option>
            </select>
            <select
              value={formData.symbol}
              onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
              className="field-sm bg-surface border-line text-ink"
              required
            >
              <option value="">{t("Seleccionar símbolo")}</option>
              {(formData.market === "crypto" ? CRYPTO_SYMBOLS : FOREX_SYMBOLS).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={formData.conditionType}
              onChange={(e) => setFormData({ ...formData, conditionType: e.target.value as AlertCondition["type"] })}
              className="field-sm bg-surface border-line text-ink"
            >
              {CONDITION_TYPES.map((c) => (
                <option key={c.value} value={c.value}>{t(c.label)}</option>
              ))}
            </select>
            <input
              type="number"
              step="any"
              value={formData.level}
              onChange={(e) => setFormData({ ...formData, level: e.target.value })}
              placeholder={t("Nivel (ej: 50000 o 2.5)")}
              className="field-sm bg-surface border-line text-ink"
              required
            />
          </div>

          <input
            type="text"
            value={formData.message}
            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
            placeholder={t("Mensaje opcional para la notificación")}
            className="field-sm bg-surface border-line text-ink"
            maxLength={100}
          />

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-[12px] text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={formData.once}
                onChange={(e) => setFormData({ ...formData, once: e.target.checked })}
                className="w-4 h-4 accent-accent rounded border-line"
              />
              {t("Solo una vez (desactivar después de saltar)")}
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-full bg-accent px-4 py-1.5 text-[11.5px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Crear alerta")}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full border border-line px-4 py-1.5 text-[11.5px] text-muted transition hover:text-ink"
            >
              {t("Cancelar")}
            </button>
          </div>
          {error && <p className="text-[11px] text-down">{error}</p>}
        </form>
      )}

      <div className="flex-1 overflow-y-auto divide-y divide-line/50">
        {alerts.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-muted">
            {t("No hay alertas configuradas")}
          </div>
        ) : (
          <>
            {alerts.filter((a) => a.isActive).map((alert) => (
              <AlertRow key={alert.id} alert={alert} onToggle={handleToggle} onDelete={handleDelete} />
            ))}
            {alerts.filter((a) => !a.isActive && a.triggeredAt).length > 0 && (
              <div className="px-4 py-2 border-t border-line/50">
                <div className="flex items-center justify-between text-[11px] text-muted mb-2">
                  <span>{t("Alertas disparadas")}</span>
                  <button
                    type="button"
                    onClick={handleClearTriggered}
                    className="text-[10px] text-accent-2 hover:text-accent underline"
                  >
                    {t("Limpiar todo")}
                  </button>
                </div>
                {alerts.filter((a) => !a.isActive && a.triggeredAt).map((alert) => (
                  <AlertRow key={alert.id} alert={alert} onToggle={handleToggle} onDelete={handleDelete} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function AlertRow({
  alert,
  onToggle,
  onDelete,
}: {
  alert: PriceAlert;
  onToggle: (alert: PriceAlert) => void;
  onDelete: (id: string) => void;
}) {
  const t = useT();
  const condition = CONDITION_TYPES.find((c) => c.value === alert.condition.type);
  const isPercentage = alert.condition.type.startsWith("change_pct");
  const conditionValue = isPercentage
    ? `${alert.condition.level}%`
    : formatPrice(alert.condition.level);
  const conditionLabel = condition
    ? `${t(condition.label)} ${conditionValue}`
    : t("Condición");

  return (
    <div className={`px-4 py-2.5 hover:bg-surface-2/50 transition-colors ${!alert.isActive ? "opacity-50" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[11px] font-medium text-ink">{alert.symbol}</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
              {alert.market === "crypto" ? t("Cripto") : t("Forex")}
            </span>
            <span
              className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${alert.isActive ? "bg-up" : "bg-muted"}`}
            />
          </div>
          <div className="mt-1 font-mono text-[10px] text-muted">
            {conditionLabel}
            {alert.message && <span className="ml-2 text-ink">— &quot;{alert.message}&quot;</span>}
            {alert.once && <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] bg-accent-2/20 text-accent-2">{t("Única vez")}</span>}
          </div>
          {alert.triggeredAt && (
            <div className="mt-1 font-mono text-[9px] text-down">
              {t("Disparada:")} {formatDateTime(new Date(alert.triggeredAt))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => onToggle(alert)}
            className={`rounded p-1.5 text-[11px] transition ${
              alert.isActive
                ? "text-muted hover:text-down hover:bg-down/10"
                : "text-muted hover:text-up hover:bg-up/10"
            }`}
            title={alert.isActive ? t("Desactivar") : t("Activar")}
          >
            {alert.isActive ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={() => onDelete(alert.id)}
            className="rounded p-1.5 text-muted hover:text-down hover:bg-down/10 transition"
            title={t("Eliminar")}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}