"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallCard() {
  const t = useT();
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone ===
          true),
  );
  const [ios] = useState(
    () =>
      typeof window !== "undefined" &&
      /iphone|ipad|ipod/i.test(window.navigator.userAgent) &&
      !/crios|fxios/i.test(window.navigator.userAgent),
  );
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    setMessage(
      choice.outcome === "accepted"
        ? t("Instalación aceptada.")
        : t("Puedes instalarla más tarde desde el menú del navegador."),
    );
    setPromptEvent(null);
  }

  return (
    <section className="mt-6 rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
            {t("aplicación")}
          </p>
          <h2 className="mt-2 font-display text-[24px] leading-tight text-ink">
            {t("Lleva Oryon en el bolsillo")}
          </h2>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-muted">
            {installed
              ? t(
                  "Ya está instalada. Las notificaciones push y la última posición guardada funcionan sin abrir el navegador.",
                )
              : t(
                  "Instala la PWA para abrir Oryon como una app. Las notificaciones push ya están disponibles; si te quedas sin red, el dashboard muestra la última posición guardada.",
                )}
          </p>
        </div>
        {!installed && promptEvent && (
          <button
            type="button"
            onClick={() => void install()}
            className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Instalar app")}
          </button>
        )}
        {installed && (
          <span className="rounded-full border border-up/30 bg-up/5 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-up">
            {t("instalada")}
          </span>
        )}
      </div>

      {!installed && ios && (
        <p className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2 text-[11px] leading-relaxed text-muted">
          {t(
            "En iPhone: abre esta página en Safari, toca Compartir y elige «Añadir a pantalla de inicio».",
          )}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
        <a
          href="/cuenta#avisos"
          className="rounded-full border border-line bg-surface px-4 py-1.5 text-ink transition hover:border-accent/40 hover:text-accent"
        >
          {t("Configurar push")}
        </a>
        <a
          href="/offline"
          className="rounded-full border border-line bg-surface px-4 py-1.5 text-muted transition hover:border-accent/40 hover:text-accent"
        >
          {t("Ver modo offline")}
        </a>
      </div>

      {message && <p className="mt-3 text-[11px] text-muted">{message}</p>}
    </section>
  );
}
