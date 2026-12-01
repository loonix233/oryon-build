"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

type StopScope = "oryon" | "manual" | "all";

interface RiskStopButtonProps {
  runningDeployments: number;
  openPositions: number;
  oryonOpen: number;
  manualOpen: number;
  mirrorOpen: number;
  telegramAuto: boolean;
}

interface StopResult {
  ok: boolean;
  scope?: StopScope;
  stoppedDeployments?: number;
  closedPositions?: number;
  closedOryon?: number;
  closedManual?: number;
  disabledRemote?: boolean;
  disabledMirror?: boolean;
  disabledTelegram?: boolean;
  errors?: string[];
  error?: string;
}

export function RiskStopButton({
  runningDeployments,
  openPositions,
  oryonOpen,
  manualOpen,
  mirrorOpen,
  telegramAuto,
}: RiskStopButtonProps) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<StopScope>("oryon");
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope }),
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

  const options: Array<{
    value: StopScope;
    label: string;
    detail: string;
    count: number;
  }> = [
    {
      value: "oryon",
      label: t("Solo las de Oryon"),
      detail: t("Despliegues, espejo y señales de Telegram"),
      count: oryonOpen,
    },
    {
      value: "manual",
      label: t("Solo mis operaciones"),
      detail: t("Lo que abriste tú a mano en MetaTrader"),
      count: manualOpen,
    },
    {
      value: "all",
      label: t("Ambas"),
      detail: t("Posiciones de Oryon y tus operaciones manuales"),
      count: openPositions,
    },
  ];

  const intro =
    scope === "manual"
      ? t(
          "Se cerrarán solo las operaciones que abriste tú. Los despliegues y el piloto remoto seguirán igual.",
        )
      : scope === "all"
        ? t(
            "Se detendrán los despliegues y se cerrarán las posiciones de Oryon y tus operaciones manuales. No se borra ninguna estrategia ni historial.",
          )
        : t(
            "Se detendrán los despliegues y se cerrarán solo las posiciones gestionadas por Oryon. No se borra ninguna estrategia ni historial.",
          );

  const note =
    scope === "manual"
      ? t(
          "Solo se cerrarán las operaciones que no llevan magic de Oryon. Los despliegues y el piloto remoto seguirán como estén.",
        )
      : scope === "all"
        ? t(
            "Se cerrarán tanto las posiciones de Oryon como tus operaciones manuales. Los bots quedarán detenidos.",
          )
        : t(
            "Las operaciones manuales que hayas abierto tú no se tocan. Solo se cierran las que llevan un magic de Oryon.",
          );

  const confirmation =
    scope === "manual"
      ? t(
          "Entiendo que se cerrarán solo mis operaciones manuales; los bots seguirán como estén.",
        )
      : scope === "all"
        ? t(
            "Entiendo que se cerrarán las posiciones de Oryon y mis operaciones manuales, y que los bots quedarán detenidos.",
          )
        : t(
            "Entiendo que se cerrarán las posiciones de Oryon y que los bots quedarán detenidos.",
          );

  const actionLabel =
    scope === "manual"
      ? t("Sí, cerrar mis operaciones")
      : scope === "all"
        ? t("Sí, cerrar todo")
        : t("Sí, detener todo y cerrar");

  const resultLabel =
    result?.scope === "manual"
      ? t("Cierre manual completado.")
      : t("Parada completada.");

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setResult(null);
          setConfirmed(false);
          setScope("oryon");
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
                {intro}
              </p>
            </header>

            <div className="px-6 py-5">
              <ul className="space-y-2 text-[12px] leading-relaxed text-ink/80">
                <li>
                  · {runningDeployments} {t("despliegues activos")}
                </li>
                <li>
                  · {openPositions} {t("posiciones abiertas en la cuenta")} (
                  {oryonOpen} {t("de Oryon")} · {manualOpen} {t("manuales")})
                </li>
                <li>
                  · {t("Espejo")}: {mirrorOpen} {t("posiciones replicadas")}
                </li>
                <li>
                  · {t("Telegram")}:{" "}
                  {telegramAuto ? t("auto-ejecución activa") : t("sin auto-ejecución")}
                </li>
              </ul>

              <fieldset className="mt-4">
                <legend className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                  {t("¿Qué quieres cerrar?")}
                </legend>
                <div className="mt-2 space-y-1.5">
                  {options.map((option) => {
                    const active = scope === option.value;
                    return (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-[12px] leading-relaxed transition ${
                          active
                            ? "border-down/40 bg-down/[0.05] text-ink"
                            : "border-line bg-surface-2/40 text-ink/75 hover:border-line/80"
                        }`}
                      >
                        <input
                          type="radio"
                          name="risk-stop-scope"
                          value={option.value}
                          checked={active}
                          onChange={() => {
                            setScope(option.value);
                            setConfirmed(false);
                            setResult(null);
                          }}
                          className="mt-0.5"
                        />
                        <span className="flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="font-medium">{option.label}</span>
                            <span className="font-mono text-[10px] text-muted">
                              {option.count}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-[11px] text-muted">
                            {option.detail}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <p className="mt-4 rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-3 py-2 text-[11px] leading-relaxed text-accent-2">
                {note}
              </p>

              <label className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-ink/80">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-0.5"
                />
                {confirmation}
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
                      <p className="font-medium">{resultLabel}</p>
                      <p className="mt-1 text-ink/80">
                        {t("Despliegues detenidos")}:{" "}
                        {result.stoppedDeployments ?? 0} ·{" "}
                        {t("cerradas de Oryon")}:{" "}
                        {result.closedOryon ?? 0} ·{" "}
                        {t("cerradas manuales")}:{" "}
                        {result.closedManual ?? 0} ·{" "}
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
                {busy ? t("Deteniendo…") : actionLabel}
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
