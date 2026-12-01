"use client";

import Link from "next/link";
import { useState } from "react";
import type { AiChartPlan } from "@/lib/ai/chart-plan";
import type { BacktestMetrics } from "@/lib/backtest/types";
import { formatPrice } from "@/lib/format";
import type { Strategy } from "@/lib/strategy/schema";
import { useT } from "@/components/I18nProvider";

interface AiOperatorPanelProps {
  strategy: Strategy;
  dataSource: "real" | "synthetic";
  metrics: BacktestMetrics;
  plan: AiChartPlan | null;
  onPlan: (plan: AiChartPlan | null) => void;
  versionId?: string | null;
}

const ACTION_STYLE: Record<
  AiChartPlan["action"],
  { label: string; className: string }
> = {
  long: {
    label: "Compra · largo",
    className: "border-up/30 bg-up/10 text-up",
  },
  short: {
    label: "Venta · corto",
    className: "border-down/30 bg-down/10 text-down",
  },
  wait: {
    label: "Esperar",
    className: "border-line bg-surface-2 text-muted",
  },
};

export function AiOperatorPanel({
  strategy,
  dataSource,
  metrics,
  plan,
  onPlan,
  versionId = null,
}: AiOperatorPanelProps) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [proposalId, setProposalId] = useState<string | null>(null);
  const [proposalStatus, setProposalStatus] = useState<string | null>(null);

  const analyze = async () => {
    setLoading(true);
    setError(null);
    setCode(null);
    setProposalId(null);
    setProposalStatus(null);

    try {
      const response = await fetch("/api/ai/chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy, dataSource, metrics, versionId }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        plan?: AiChartPlan;
        model?: string;
        error?: string;
        code?: string;
        proposalId?: string | null;
        proposalStatus?: string | null;
      };

      if (!response.ok || !data.ok || !data.plan) {
        setError(data.error ?? "No se pudo analizar el gráfico.");
        setCode(typeof data.code === "string" ? data.code : null);
        onPlan(null);
        return;
      }

      setModel(typeof data.model === "string" ? data.model : null);
      setProposalId(
        typeof data.proposalId === "string" ? data.proposalId : null,
      );
      setProposalStatus(
        typeof data.proposalStatus === "string" ? data.proposalStatus : null,
      );
      onPlan(data.plan);
    } catch {
      setError(t("Fallo de red al llamar al operador IA."));
      onPlan(null);
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    onPlan(null);
    setError(null);
    setCode(null);
    setProposalId(null);
    setProposalStatus(null);
  };

  const style = plan ? ACTION_STYLE[plan.action] : null;

  return (
    <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-5 py-3.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Operador IA")}
          </h3>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-accent">
            {t("propuesta · no envía órdenes")}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {plan ? (
            <button
              type="button"
              onClick={clear}
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink"
            >
              {t("Quitar")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={analyze}
            disabled={loading}
            className="rounded-full bg-accent px-4 py-1.5 text-[11.5px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? t("Analizando…")
              : plan
                ? t("Analizar de nuevo")
                : t("Analizar con IA")}
          </button>
        </div>
      </header>

      {error ? (
        <div className="px-5 py-4">
          <p className="text-[12px] leading-relaxed text-down">{error}</p>
          {code === "not_configured" ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {t("Conecta tu proveedor de IA en")}{" "}
              <Link
                href="/operador"
                className="font-medium text-accent underline decoration-accent/30 underline-offset-2"
              >
                {t("Operador → IA")}
              </Link>
              .
            </p>
          ) : null}
          {code === "local_unreachable" ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {t(
                "Comprueba que Ollama, LM Studio o el proxy local estén arrancados.",
              )}
            </p>
          ) : null}
          {code &&
          ["insufficient_quota", "unauthorized", "rate_limited", "model_not_found", "timeout"].includes(
            code,
          ) ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {t("Revisa la clave y el modelo en")}{" "}
              <Link
                href="/operador"
                className="font-medium text-accent underline decoration-accent/30 underline-offset-2"
              >
                {t("Operador → IA")}
              </Link>
              .
            </p>
          ) : null}
        </div>
      ) : null}

      {!plan && !error ? (
        <p className="px-5 py-4 text-[12px] leading-[1.75] text-muted">
          {t("La IA lee las últimas velas y el resultado del backtest, y propone una operación con entrada, stop y objetivo. La verás dibujada en el gráfico. No se envía nada al bróker: la decisión sigue siendo tuya.")}
        </p>
      ) : null}

      {plan && style ? (
        <div className="px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] ${style.className}`}
            >
              {t(style.label)}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              {t("confianza")} {plan.confidence}%
            </span>
            <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-surface-2 sm:block">
              <span
                className="block h-full rounded-full bg-accent"
                style={{ width: `${plan.confidence}%` }}
              />
            </span>
            {model ? (
              <span className="ml-auto font-mono text-[9px] text-muted/60">
                {model}
              </span>
            ) : null}
          </div>

          {plan.action !== "wait" ? (
            <dl className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line/70">
              <div className="bg-surface px-3 py-2.5">
                <dt className="text-[9px] uppercase tracking-[0.14em] text-muted/80">
                  {t("Entrada")}
                </dt>
                <dd className="mt-1 font-mono text-[13px] text-accent">
                  {formatPrice(plan.entry as number)}
                </dd>
              </div>
              <div className="bg-surface px-3 py-2.5">
                <dt className="text-[9px] uppercase tracking-[0.14em] text-muted/80">
                  {t("Stop")}
                </dt>
                <dd className="mt-1 font-mono text-[13px] text-down">
                  {formatPrice(plan.stop as number)}
                </dd>
              </div>
              <div className="bg-surface px-3 py-2.5">
                <dt className="text-[9px] uppercase tracking-[0.14em] text-muted/80">
                  {t("Objetivo")}
                </dt>
                <dd className="mt-1 font-mono text-[13px] text-up">
                  {formatPrice(plan.target as number)}
                </dd>
              </div>
            </dl>
          ) : null}

          {plan.rationale ? (
            <p className="mt-3 text-[12.5px] leading-[1.75] text-ink/80">
              {plan.rationale}
            </p>
          ) : null}

          {plan.invalidation ? (
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                {t("se invalida si")}
              </span>
              {plan.invalidation}
            </p>
          ) : null}

          {plan.horizon ? (
            <p className="mt-1.5 font-mono text-[10px] text-muted/65">
              {t("Horizonte:")} {plan.horizon}
            </p>
          ) : null}

          {proposalId ? (
            <p className="mt-3 rounded-lg border border-line/70 bg-surface-2/60 px-3 py-2 text-[10.5px] leading-relaxed text-muted">
              {t("Guardada en el")}{" "}
              <Link
                href="/operador"
                className="text-accent transition hover:underline"
              >
                {t("historial del operador")}
              </Link>
              {proposalStatus === "open"
                ? t(" · se sigue en papel con las próximas velas.")
                : proposalStatus === "untracked"
                  ? t(" · con datos sintéticos no se hace seguimiento.")
                  : proposalStatus === "wait"
                    ? t(" · sin operación que seguir.")
                    : "."}
            </p>
          ) : null}

          <p className="mt-3 border-t border-line/60 pt-2.5 text-[10.5px] leading-relaxed text-muted/70">
            {t("Estimación del modelo sobre datos históricos. No es asesoramiento financiero ni garantiza resultados.")}
          </p>
        </div>
      ) : null}
    </section>
  );
}
