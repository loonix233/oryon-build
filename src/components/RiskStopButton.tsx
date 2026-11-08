"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

interface RiskStopButtonProps {
  runningDeployments: number;
  openPositions: number;
  mirrorOpen: number;
  telegramAuto: boolean;
}

interface StopResult {
  ok: boolean;
  stoppedDeployments?: number;
  closedPositions?: number;
  disabledRemote?: boolean;
  disabledMirror?: boolean;
  disabledTelegram?: boolean;
  errors?: string[];
  error?: string;
}

export function RiskStopButton({
  runningDeployments,
  openPositions,
  mirrorOpen,
  telegramAuto,
}: RiskStopButtonProps) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<StopResult | null>(null);

  const submit = async () => {
    if (!confirmed || busy) return;
    setBusy(true);
    setResult(null);

    try {
      const response = await fetch("/api/risk/stop-all", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | StopResult
        | null;

      if (!response.ok || !payload?.ok) {
        setResult({
          ok: false,
          error:
            payload?.error ?? t("No se pudo completar la parada global."),
        });
        return;
      }

      setResult(payload);
      setConfirmed(false);
      router.refresh();
    } catch {
      setResult({
        ok: false,
        error: t("Fallo de red al ejecutar la parada global."),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setResult(null);
          setConfirmed(false);
        }}
        className="rounded-full bg-down px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-down/90"
      >
        {t("Detener todo y cerrar posiciones")}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="risk-stop-title"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 pt-[6vh] backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-down/30 bg-surface shadow-2xl"
          >
            <header className="border-b border-line/70 px-6 py-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-down">
                {t("Riesgo")}
              </p>
              <h2
                id="risk-stop-title"
                className="mt-1.5 font-display text-[26px] leading-none tracking-tight text-ink"
              >
                {t("Parada global")}
              </h2>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                {t(
                  "Se detendrán los despliegues y se cerrarán solo las posiciones gestionadas por Oryon. No se borra ninguna estrategia ni historial.",
                )}
              </p>
            </header>

            <div className="px-6 py-5">
              <ul className="space-y-2 text-[12px] leading-relaxed text-ink/80">
                <li>
                  · {runningDeployments} {t("despliegues activos")}
                </li>
                <li>
                  · {openPositions} {t("posiciones abiertas en la cuenta")}
                </li>
                <li>
                  · {t("Espejo")}: {mirrorOpen} {t("posiciones replicadas")}
                </li>
                <li>
                  · {t("Telegram")}:{" "}
                  {telegramAuto ? t("auto-ejecución activa") : t("sin auto-ejecución")}
                </li>
              </ul>

              <p className="mt-4 rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-3 py-2 text-[11px] leading-relaxed text-accent-2">
                {t(
                  "Las operaciones manuales que hayas abierto tú no se tocan. Solo se cierran las que llevan un magic de Oryon.",
                )}
              </p>

              <label className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-ink/80">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-0.5"
                />
                {t(
                  "Entiendo que se cerrarán las posiciones de Oryon y que los bots quedarán detenidos.",
                )}
              </label>

              {result && (
                <div
                  className={`mt-4 rounded-lg border px-4 py-3 text-[12px] leading-relaxed ${
                    result.ok
                      ? "border-up/30 bg-up/[0.05] text-up"
                      : "border-down/30 bg-down/[0.05] text-down"
                  }`}
                >
                  {result.ok ? (
                    <>
                      <p className="font-medium">
                        {t("Parada completada.")}
                      </p>
                      <p className="mt-1 text-ink/80">
                        {t("Despliegues detenidos")}:{" "}
                        {result.stoppedDeployments ?? 0} ·{" "}
                        {t("posiciones cerradas")}:{" "}
                        {result.closedPositions ?? 0} ·{" "}
                        {t("piloto remoto")}:{" "}
                        {result.disabledRemote ? t("desactivado") : t("sin cambios")}{" "}
                        · {t("espejo")}:{" "}
                        {result.disabledMirror ? t("desactivado") : t("sin cambios")}{" "}
                        · {t("Telegram")}:{" "}
                        {result.disabledTelegram
                          ? t("desactivado")
                          : t("sin cambios")}
                      </p>
                    </>
                  ) : (
                    <p>{result.error}</p>
                  )}

                  {result.errors && result.errors.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-down">
                      {result.errors.map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-line/70 px-6 py-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-line px-4 py-2 text-[12px] text-muted transition hover:text-ink"
              >
                {t("Cerrar")}
              </button>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={!confirmed || busy}
                className="rounded-full bg-down px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-down/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy
                  ? t("Deteniendo…")
                  : t("Sí, detener todo y cerrar")}
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
