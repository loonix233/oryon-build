"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { groupLabel } from "@/lib/strategy/describe";
import type { Strategy } from "@/lib/strategy/schema";
import { FieldHelp } from "@/components/FieldHelp";
import { indicatorLabel } from "@/lib/strategy/indicator-meta";
import { HELP } from "@/lib/ui/help";
import { useT } from "@/components/I18nProvider";

interface Proposal {
  strategy: Strategy;
  notes: string;
  model: string;
}

interface AiStrategyDialogProps {
  open: boolean;
  currentStrategy: Strategy;
  onClose: () => void;
  onApply: (strategy: Strategy) => void;
}

const EXAMPLES = [
  "RSI 14 en EURUSD 1h: compra al salir de sobreventa y vende al salir de sobrecompra. Stop 1,5% y objetivo 3%.",
  "Cruce de EMA 20/50 en BTCUSD 4h, solo largos, con stop 2% y sin objetivo fijo.",
  "Precio por encima de SMA 50 y RSI 14 entre 40 y 60 en ETHUSD 1h, con stop 1% y objetivo 2%.",
];

const MARKET_LABEL = { forex: "Forex", crypto: "Cripto" } as const;
const DIRECTION_LABEL = {
  long: "Solo largo",
  short: "Solo corto",
  both: "Largo y corto",
} as const;

export function AiStrategyDialog({
  open,
  currentStrategy,
  onClose,
  onApply,
}: AiStrategyDialogProps) {
  const t = useT();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [proposal, setProposal] = useState<Proposal | null>(null);

  if (!open) return null;

  const reset = () => {
    setError(null);
    setCode(null);
    setIssues([]);
    setProposal(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const generate = async () => {
    if (prompt.trim().length < 8) {
      setError(t("Describe la estrategia con un poco más de detalle."));
      return;
    }

    setLoading(true);
    reset();

    try {
      const response = await fetch("/api/ai/strategy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, base: currentStrategy }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "No se pudo generar la propuesta.");
        setCode(typeof data.code === "string" ? data.code : null);
        setIssues(Array.isArray(data.issues) ? data.issues : []);
        return;
      }

      setProposal(data as Proposal);
    } catch {
      setError(t("Fallo de red al llamar al asistente."));
    } finally {
      setLoading(false);
    }
  };

  const apply = () => {
    if (!proposal) return;
    onApply(proposal.strategy);
    close();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-title"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
      onClick={close}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 pt-[8vh] backdrop-blur-sm sm:p-6 sm:pt-[10vh]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-line bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-6 py-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-accent">
              {t("asistente")}
            </p>
            <h2
              id="ai-title"
              className="mt-1.5 font-display text-[26px] leading-none tracking-tight text-ink"
            >
              {t("Proponer una estrategia")}
            </h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              {t("La IA devuelve una definición validada. No se guarda ni se ejecuta hasta que la apliques y decidas guardarla.")}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t("Cerrar")}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 font-mono text-[12px] text-muted transition hover:border-accent/40 hover:text-accent"
          >
            ×
          </button>
        </header>

        <div className="px-6 py-5">
          <label
            htmlFor="ai-prompt"
            className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70"
          >
            {t("qué quieres probar")}
            <FieldHelp
              text={HELP.ai.prompt}
              label={t("Cómo describir la estrategia a la IA")}
            />
          </label>
          <textarea
            id="ai-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            rows={4}
            maxLength={2_000}
            autoFocus
            placeholder={t("Ej.: RSI 14 en EURUSD 1h, entra al salir de sobreventa, stop 1,5% y objetivo 3%.")}
            className="field mt-2 resize-y leading-relaxed"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setPrompt(example)}
                className="rounded-full border border-line bg-surface-2/40 px-3 py-1 text-left text-[10px] leading-tight text-muted transition hover:border-accent/35 hover:text-ink"
              >
                {example.length > 58 ? `${example.slice(0, 58)}…` : example}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-down/30 bg-down/[0.05] px-4 py-3 text-[12px] leading-relaxed text-down">
              <p>{error}</p>
              {code === "not_configured" && (
                <p className="mt-2 text-[11px] leading-relaxed text-down/85">
                  {t("Conecta tu proveedor de IA en")}{" "}
                  <Link
                    href="/operador"
                    className="font-medium underline decoration-down/40 underline-offset-2"
                  >
                    {t("Operador → IA")}
                  </Link>
                  . {t("Puedes usar OpenAI, OpenRouter, Groq, Ollama o LM Studio.")}
                </p>
              )}
              {issues.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[11px] text-down/85">
                  {issues.slice(0, 6).map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="font-mono text-[10px] text-muted/60">
              {proposal
                ? t("propuesta de modelo").replace("{model}", proposal.model)
                : t("sin guardar nada")}
            </p>
            <button
              type="button"
              onClick={generate}
              disabled={loading}
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-40"
            >
              {loading
                ? t("Generando…")
                : proposal
                  ? t("Volver a generar")
                  : t("Generar propuesta")}
            </button>
          </div>

          {proposal && (
            <ProposalPreview
              proposal={proposal}
              onApply={apply}
              onDiscard={() => setProposal(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ProposalPreview({
  proposal,
  onApply,
  onDiscard,
}: {
  proposal: Proposal;
  onApply: () => void;
  onDiscard: () => void;
}) {
  const t = useT();
  const { strategy, notes } = proposal;
  const indicators = strategy.indicators;

  const rows = [
    ["Entrada largo", groupLabel(strategy.entry.long, indicators)],
    ["Entrada corto", groupLabel(strategy.entry.short, indicators)],
    ["Salida largo", groupLabel(strategy.exit.long, indicators)],
    ["Salida corto", groupLabel(strategy.exit.short, indicators)],
  ];

  const pct = (value: number) =>
    `${value.toLocaleString("es-ES", { maximumFractionDigits: 2 })}%`;

  const risk = [
    `${pct(strategy.risk.positionSizePct)} ${t("por operación")}`,
    strategy.risk.stopLossPct === null
      ? "sin stop"
      : `stop ${pct(strategy.risk.stopLossPct)}`,
    strategy.risk.takeProfitPct === null
      ? "sin objetivo"
      : `objetivo ${pct(strategy.risk.takeProfitPct)}`,
    strategy.risk.maxBarsInTrade === null
      ? "sin límite de velas"
      : `máx. ${strategy.risk.maxBarsInTrade} velas`,
  ].join(" · ");

  return (
    <section className="mt-5 overflow-hidden rounded-xl border border-accent/25 bg-accent/[0.03]">
      <div className="border-b border-accent/15 px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-[20px] leading-tight text-ink">
            {strategy.name}
          </h3>
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-accent">
            {t("propuesta")}
          </span>
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          {strategy.description}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/80">
          <Tag>{t(MARKET_LABEL[strategy.market])}</Tag>
          <Tag>{strategy.symbol}</Tag>
          <Tag>{strategy.timeframe}</Tag>
          <Tag>{t(DIRECTION_LABEL[strategy.direction])}</Tag>
          <Tag>{strategy.reverseOnOpposite ? t("revierte") : t("no revierte")}</Tag>
        </div>
      </div>

      <dl className="divide-y divide-line/50 px-4">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid gap-1 py-2.5 sm:grid-cols-[110px_1fr] sm:gap-3"
          >
            <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
              {label}
            </dt>
            <dd className="font-mono text-[11px] leading-relaxed text-ink/80">
              {value}
            </dd>
          </div>
        ))}
        <div className="grid gap-1 py-2.5 sm:grid-cols-[110px_1fr] sm:gap-3">
          <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
            {t("indicadores")}
          </dt>
          <dd className="font-mono text-[11px] leading-relaxed text-ink/80">
            {indicators.length > 0
              ? indicators.map(indicatorLabel).join(" · ")
              : "ninguno"}
          </dd>
        </div>
        <div className="grid gap-1 py-2.5 sm:grid-cols-[110px_1fr] sm:gap-3">
          <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
            {t("riesgo")}
          </dt>
          <dd className="font-mono text-[11px] leading-relaxed text-ink/80">
            {risk}
          </dd>
        </div>
      </dl>

      {notes && (
        <p className="border-t border-accent/15 px-4 py-3 text-[11px] italic leading-relaxed text-muted">
          {notes}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-accent/15 px-4 py-3">
        <button
          type="button"
          onClick={onDiscard}
          className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-muted transition hover:text-ink"
        >
          {t("Descartar")}
        </button>
        <button
          type="button"
          onClick={onApply}
          className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
        >
          {t("Aplicar al editor")}
        </button>
      </div>
    </section>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-line/70 bg-surface px-2 py-0.5">
      {children}
    </span>
  );
}
