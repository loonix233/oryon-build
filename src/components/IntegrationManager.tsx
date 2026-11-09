"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import { CopyTextButton } from "@/components/CopyTextButton";
import type { IntegrationKind, IntegrationView } from "@/lib/integrations/types";

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

export function IntegrationManager({
  initial,
}: {
  initial: IntegrationView[];
}) {
  const t = useT();
  const [integrations, setIntegrations] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);

  const [tvLabel, setTvLabel] = useState("");
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [testnet, setTestnet] = useState(true);
  const [clientId, setClientId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [environment, setEnvironment] = useState("demo");

  async function create(
    kind: IntegrationKind,
    config: Record<string, unknown>,
    secret?: string,
  ) {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    setWebhookUrl(null);
    try {
      const response = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          label: kind === "tradingview" ? tvLabel : label,
          config,
          secret,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            integration?: IntegrationView;
            webhookUrl?: string;
          }
        | null;
      if (!response.ok || !payload?.ok || !payload.integration) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo crear la integración."),
        });
        return;
      }
      setIntegrations((current) => [...current, payload.integration!]);
      if (payload.webhookUrl) {
        setWebhookUrl(`${window.location.origin}${payload.webhookUrl}`);
      }
      setFeedback({
        kind: "ok",
        text:
          kind === "tradingview"
            ? t("Webhook creado. Copia la URL ahora: no se vuelve a mostrar.")
            : t("Conexión guardada."),
      });
      if (kind === "tradingview") setTvLabel("");
      else {
        setLabel("");
        setApiKey("");
        setApiSecret("");
        setClientId("");
        setAccountId("");
      }
    } catch {
      setFeedback({ kind: "error", text: t("Fallo de red.") });
    } finally {
      setBusy(false);
    }
  }

  async function test(id: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/integrations/${id}/test`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; result?: { message?: string } }
        | null;
      setFeedback({
        kind: payload?.ok ? "ok" : "error",
        text: payload?.result?.message ?? t("Prueba completada."),
      });
      const list = await fetch("/api/integrations");
      const data = (await list.json().catch(() => null)) as
        | { integrations?: IntegrationView[] }
        | null;
      if (data?.integrations) setIntegrations(data.integrations);
    } catch {
      setFeedback({ kind: "error", text: t("Fallo de red.") });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(t("¿Eliminar esta integración?"))) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/integrations/${id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setIntegrations((current) => current.filter((item) => item.id !== id));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-5">
      {feedback && (
        <p
          className={`rounded-lg border px-3 py-2 text-[11.5px] leading-relaxed ${
            feedback.kind === "ok"
              ? "border-up/30 bg-up/5 text-up"
              : "border-down/30 bg-down/5 text-down"
          }`}
        >
          {feedback.text}
        </p>
      )}

      <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
          {t("tradingview")}
        </p>
        <h2 className="mt-2 font-display text-[24px] leading-tight text-ink">
          {t("Alertas por webhook")}
        </h2>
        <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
          {t(
            "Crea una URL y pégala en la alerta de TradingView. Oryon guarda la señal para revisión; no envía órdenes sola.",
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex min-w-[180px] flex-1 flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("etiqueta")}
            </span>
            <input
              value={tvLabel}
              onChange={(event) => setTvLabel(event.target.value)}
              placeholder="TradingView"
              className="field"
            />
          </label>
          <button
            type="button"
            onClick={() => void create("tradingview", {})}
            disabled={busy}
            className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
          >
            {t("Crear webhook")}
          </button>
        </div>

        {integrations.filter((item) => item.kind === "tradingview").length >
          0 && (
          <div className="mt-3 flex flex-col gap-2">
            {integrations
              .filter((item) => item.kind === "tradingview")
              .map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2"
                >
                  <p className="text-[10.5px] text-muted">
                    {item.label} · {item.status} · {item.eventCount}{" "}
                    {t("eventos")}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void test(item.id)}
                      disabled={busy}
                      className="text-[10px] text-muted transition hover:text-accent disabled:opacity-50"
                    >
                      {t("Probar")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(item.id)}
                      disabled={busy}
                      className="text-[10px] text-muted/60 transition hover:text-down disabled:opacity-50"
                    >
                      {t("Eliminar")}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}

        {webhookUrl && (
          <div className="mt-3 rounded-lg border border-accent/30 bg-accent/[0.04] p-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-accent">
              {t("URL del webhook")}
            </p>
            <code className="mt-1 block break-all font-mono text-[10px] leading-relaxed text-muted">
              {webhookUrl}
            </code>
            <div className="mt-2">
              <CopyTextButton value={webhookUrl} label={t("Copiar URL")} />
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
              {t(
                "Ejemplo de cuerpo: {\"symbol\":\"EURUSD\",\"side\":\"buy\",\"price\":1.085,\"sl\":1.08,\"tp\":1.095}",
              )}
            </p>
          </div>
        )}
      </section>

      <BrokerCard
        kind="binance"
        title="Binance"
        mine={integrations.filter((item) => item.kind === "binance")}
        label={label}
        setLabel={setLabel}
        apiKey={apiKey}
        setApiKey={setApiKey}
        apiSecret={apiSecret}
        setApiSecret={setApiSecret}
        testnet={testnet}
        setTestnet={setTestnet}
        busy={busy}
        onCreate={() =>
          void create("binance", {
            apiKey: apiKey.trim(),
            testnet,
          }, apiSecret)
        }
        onTest={test}
        onRemove={remove}
      />

      <BrokerCard
        kind="bybit"
        title="Bybit"
        mine={integrations.filter((item) => item.kind === "bybit")}
        label={label}
        setLabel={setLabel}
        apiKey={apiKey}
        setApiKey={setApiKey}
        apiSecret={apiSecret}
        setApiSecret={setApiSecret}
        testnet={testnet}
        setTestnet={setTestnet}
        busy={busy}
        onCreate={() =>
          void create("bybit", {
            apiKey: apiKey.trim(),
            testnet,
          }, apiSecret)
        }
        onTest={test}
        onRemove={remove}
      />

      <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
          cTrader
        </p>
        <h2 className="mt-2 font-display text-[24px] leading-tight text-ink">
          {t("Configuración OAuth")}
        </h2>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          {t(
            "Guarda las credenciales de tu aplicación cTrader. El flujo OAuth y la lectura de cuenta se completarán en una fase posterior; no se enrutan órdenes todavía.",
          )}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("etiqueta")}
            </span>
            <input value={label} onChange={(event) => setLabel(event.target.value)} className="field" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              Client ID
            </span>
            <input value={clientId} onChange={(event) => setClientId(event.target.value)} className="field font-mono" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("cuenta")}
            </span>
            <input value={accountId} onChange={(event) => setAccountId(event.target.value)} className="field font-mono" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("entorno")}
            </span>
            <select value={environment} onChange={(event) => setEnvironment(event.target.value)} className="field">
              <option value="demo">demo</option>
              <option value="live">live</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              Client secret
            </span>
            <input
              type="password"
              value={apiSecret}
              onChange={(event) => setApiSecret(event.target.value)}
              className="field font-mono"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() =>
            void create(
              "ctrader",
              { clientId, accountId, environment },
              apiSecret,
            )
          }
          disabled={busy}
          className="mt-3 rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          {t("Guardar configuración")}
        </button>
      </section>

      {integrations.filter((item) => item.kind !== "tradingview").length > 0 && (
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Conexiones guardadas")}
          </h2>
          <div className="mt-3 flex flex-col gap-2">
            {integrations
              .filter((item) => item.kind !== "tradingview")
              .map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2.5"
                >
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/85">
                      {item.kind} · {item.label}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      {item.status}
                      {item.lastError ? ` · ${item.lastError}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void test(item.id)}
                      disabled={busy}
                      className="rounded-full border border-line px-3 py-1 text-[10px] text-muted transition hover:text-accent disabled:opacity-50"
                    >
                      {t("Probar")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(item.id)}
                      disabled={busy}
                      className="text-[10px] text-muted/60 transition hover:text-down disabled:opacity-50"
                    >
                      {t("Eliminar")}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}

function BrokerCard({
  title,
  mine,
  label,
  setLabel,
  apiKey,
  setApiKey,
  apiSecret,
  setApiSecret,
  testnet,
  setTestnet,
  busy,
  onCreate,
  onTest,
  onRemove,
}: {
  kind: IntegrationKind;
  title: string;
  mine: IntegrationView[];
  label: string;
  setLabel: (value: string) => void;
  apiKey: string;
  setApiKey: (value: string) => void;
  apiSecret: string;
  setApiSecret: (value: string) => void;
  testnet: boolean;
  setTestnet: (value: boolean) => void;
  busy: boolean;
  onCreate: () => void;
  onTest: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const t = useT();
  return (
    <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
      <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
        {title}
      </p>
      <h2 className="mt-2 font-display text-[24px] leading-tight text-ink">
        {t("Conexión de solo lectura")}
      </h2>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">
        {t(
          "Guarda claves con permiso de lectura para consultar saldo y estado. La ejecución de órdenes sigue reservada a MT5 por ahora.",
        )}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
            {t("etiqueta")}
          </span>
          <input value={label} onChange={(event) => setLabel(event.target.value)} className="field" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
            API key
          </span>
          <input value={apiKey} onChange={(event) => setApiKey(event.target.value)} className="field font-mono" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
            API secret
          </span>
          <input
            type="password"
            value={apiSecret}
            onChange={(event) => setApiSecret(event.target.value)}
            className="field font-mono"
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-[11px] text-muted">
          <input
            type="checkbox"
            checked={testnet}
            onChange={(event) => setTestnet(event.target.checked)}
          />
          {t("usar testnet")}
        </label>
      </div>
      <button
        type="button"
        onClick={onCreate}
        disabled={busy}
        className="mt-2 rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
      >
        {t("Guardar conexión")}
      </button>

      {mine.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {mine.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2"
            >
              <p className="text-[10.5px] text-muted">
                {item.label} · {item.status}
                {item.lastError ? ` · ${item.lastError}` : ""}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onTest(item.id)}
                  disabled={busy}
                  className="text-[10px] text-muted transition hover:text-accent disabled:opacity-50"
                >
                  {t("Probar")}
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  disabled={busy}
                  className="text-[10px] text-muted/60 transition hover:text-down disabled:opacity-50"
                >
                  {t("Eliminar")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
