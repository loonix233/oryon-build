"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";

interface VersionOption {
  id: string;
  version: number;
}

interface StrategyTransferActionsProps {
  strategyId: string;
  versions: VersionOption[];
}

/**
 * Exportar una versión como JSON y crear/revocar un enlace público de solo
 * lectura. El token del enlace solo se muestra una vez; si se pierde, se
 * genera otro y el anterior deja de funcionar.
 */
export function StrategyTransferActions({
  strategyId,
  versions,
}: StrategyTransferActionsProps) {
  const t = useT();
  const [versionId, setVersionId] = useState(
    versions.at(-1)?.id ?? versions[0]?.id ?? "",
  );
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selected = versions.find((version) => version.id === versionId);

  const share = async () => {
    if (!versionId) return;
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const response = await fetch(`/api/strategies/${strategyId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; url?: string; error?: string }
        | null;

      if (!response.ok || !data?.ok || !data.url) {
        setError(data?.error ?? t("No se pudo crear el enlace."));
        return;
      }

      setShareUrl(data.url);
    } catch {
      setError(t("Fallo de red al crear el enlace."));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!versionId) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/strategies/${strategyId}/share`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(data?.error ?? t("No se pudo revocar el enlace."));
        return;
      }
      setShareUrl(null);
      setCopied(false);
    } catch {
      setError(t("Fallo de red al revocar el enlace."));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setError(t("No se pudo copiar; selecciona el enlace a mano."));
    }
  };

  const exportHref = `/api/strategies/${strategyId}/export?version=${encodeURIComponent(
    versionId,
  )}`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {versions.length > 1 && (
          <select
            value={versionId}
            onChange={(event) => {
              setVersionId(event.target.value);
              setShareUrl(null);
              setCopied(false);
            }}
            className="rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-accent/50"
            aria-label={t("Versión para exportar o compartir")}
          >
            {versions.map((version) => (
              <option key={version.id} value={version.id}>
                {t("v")}
                {version.version}
              </option>
            ))}
          </select>
        )}

        <a
          href={exportHref}
          className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
        >
          {t("Exportar JSON")}
        </a>

        <button
          type="button"
          onClick={share}
          disabled={busy || !versionId}
          className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
        >
          {busy ? t("Creando…") : t("Compartir enlace")}
        </button>

        {selected && versions.length > 1 && (
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted/60">
            {t("Se compartirá la versión")} v{selected.version}
          </span>
        )}
      </div>

      {shareUrl && (
        <div className="w-[min(100%,22rem)] rounded-xl border border-accent/30 bg-accent/[0.04] p-3">
          <p className="text-[11px] leading-relaxed text-muted">
            {t(
              "Cualquiera con este enlace puede ver la estrategia y descargarla. No incluye tu cuenta.",
            )}
          </p>
          <div className="mt-2 flex gap-2">
            <input
              readOnly
              value={shareUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 rounded-lg border border-line bg-paper/70 px-2.5 py-1.5 font-mono text-[10px] text-ink outline-none"
              aria-label={t("Enlace público")}
            />
            <button
              type="button"
              onClick={copy}
              className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-medium text-paper"
            >
              {copied ? t("Copiado") : t("Copiar")}
            </button>
          </div>
          <button
            type="button"
            onClick={revoke}
            disabled={busy}
            className="mt-2 text-[11px] text-down underline decoration-down/40 underline-offset-2 hover:decoration-down disabled:opacity-50"
          >
            {t("Revocar enlace")}
          </button>
        </div>
      )}

      {error && (
        <p className="text-[11px] leading-relaxed text-down">{error}</p>
      )}
    </div>
  );
}
