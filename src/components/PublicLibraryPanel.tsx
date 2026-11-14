"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";
import type { PublicationState } from "@/lib/library/publish";

interface VersionOption {
  id: string;
  version: number;
}

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

export function PublicLibraryPanel({
  strategyId,
  strategyName,
  strategyDescription,
  versions,
}: {
  strategyId: string;
  strategyName: string;
  strategyDescription: string;
  versions: VersionOption[];
}) {
  const t = useT();
  const [versionId, setVersionId] = useState(
    versions.at(-1)?.id ?? versions[0]?.id ?? "",
  );
  const [state, setState] = useState<PublicationState | null>(null);
  const [title, setTitle] = useState(strategyName);
  const [summary, setSummary] = useState(strategyDescription);
  const [tags, setTags] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    if (!versionId) return;
    let active = true;
    void (async () => {
      try {
        const response = await fetch(
          `/api/strategies/${strategyId}/share?versionId=${encodeURIComponent(versionId)}`,
          { cache: "no-store" },
        );
        const payload = (await response.json().catch(() => null)) as
          | { ok?: boolean; share?: PublicationState; error?: string }
          | null;
        if (!active) return;
        if (!response.ok || !payload?.ok || !payload.share) {
          setFeedback({
            kind: "error",
            text: payload?.error ?? t("No se pudo leer el estado público."),
          });
          setState(null);
          return;
        }
        setState(payload.share);
        setTitle(payload.share.title);
        setSummary(payload.share.summary);
        setTags(payload.share.tags.join(", "));
      } catch {
        if (active) {
          setFeedback({
            kind: "error",
            text: t("Fallo de red al leer el estado público."),
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [strategyId, versionId, t]);

  async function publish() {
    if (busy || !versionId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/strategies/${strategyId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId,
          public: true,
          title,
          summary,
          tags,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; share?: PublicationState; error?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.share) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo publicar la estrategia."),
        });
        return;
      }
      setState(payload.share);
      setTitle(payload.share.title);
      setSummary(payload.share.summary);
      setTags(payload.share.tags.join(", "));
      setFeedback({
        kind: "ok",
        text:
          payload.share.publishedAt && state?.isPublic
            ? t("Datos públicos actualizados.")
            : t("Estrategia publicada en la biblioteca."),
      });
    } catch {
      setFeedback({
        kind: "error",
        text: t("Fallo de red al publicar la estrategia."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function unpublish() {
    if (busy || !versionId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/strategies/${strategyId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId, public: false }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; share?: PublicationState; error?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.share) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo despublicar."),
        });
        return;
      }
      setState(payload.share);
      setFeedback({ kind: "ok", text: t("Estrategia retirada de la biblioteca.") });
    } catch {
      setFeedback({
        kind: "error",
        text: t("Fallo de red al despublicar."),
      });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="card-shadow-sm mt-6 rounded-xl border border-line bg-surface p-5">
        <div className="h-4 w-40 animate-pulse rounded bg-surface-2" />
        <div className="mt-3 h-20 animate-pulse rounded bg-surface-2" />
      </section>
    );
  }

  return (
    <section
      id="publicar"
      className="card-shadow-sm mt-6 scroll-mt-24 rounded-xl border border-line bg-surface p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("biblioteca pública")}
          </h2>
          <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-muted">
            {t(
              "Publica esta versión para que cualquiera pueda verla y clonarla. Tu correo y tu cuenta no se muestran. Publicar no revela el enlace secreto.",
            )}
          </p>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.12em] ${
            state?.isPublic
              ? "border-up/30 bg-up/5 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {state?.isPublic ? t("publicada") : t("no publicada")}
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="flex flex-col gap-3">
          {versions.length > 1 && (
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                {t("versión")}
              </span>
              <select
                value={versionId}
                onChange={(event) => {
                  setVersionId(event.target.value);
                  setFeedback(null);
                }}
                className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[11px] text-ink outline-none focus:border-accent/50"
              >
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    v{version.version}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("título público")}
            </span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("etiquetas")}
            </span>
            <input
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder={t("tendencia, rsi, cripto…")}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
            />
            <span className="text-[10px] leading-relaxed text-muted/70">
              {t(
                "Separadas por comas. Se añaden etiquetas automáticas de mercado, temporalidad e indicadores.",
              )}
            </span>
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("resumen público")}
          </span>
          <textarea
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            maxLength={500}
            rows={6}
            className="min-h-[130px] rounded-lg border border-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-accent/50"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void publish()}
          disabled={busy}
          className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          {busy
            ? t("Guardando…")
            : state?.isPublic
              ? t("Actualizar datos públicos")
              : t("Publicar en la biblioteca")}
        </button>
        {state?.isPublic && (
          <>
            <a
              href={state.publicUrl ?? "#"}
              className="rounded-full border border-line px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Ver página pública")}
            </a>
            <button
              type="button"
              onClick={() => void unpublish()}
              disabled={busy}
              className="text-[11px] text-down underline decoration-down/40 underline-offset-2 transition hover:decoration-down disabled:opacity-50"
            >
              {t("Despublicar")}
            </button>
          </>
        )}
      </div>

      {state?.metrics && (
        <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted/60">
          {state.metrics.hasMetrics
            ? `${t("métricas")}: ${state.metrics.netProfitPct.toFixed(2)}% · dd ${state.metrics.maxDrawdownPct.toFixed(2)}% · ${state.metrics.totalTrades} ops`
            : t("sin backtest: la ficha mostrará el estado vacío de métricas")}
        </p>
      )}

      {feedback && (
        <p
          className={`mt-2 text-[11px] leading-relaxed ${
            feedback.kind === "ok" ? "text-up" : "text-down"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
