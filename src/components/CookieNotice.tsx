"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLocale, useT } from "@/components/I18nProvider";
import { CONSENT_KEY, LEGACY_CONSENT_KEYS } from "@/lib/cookies/consent";
import { CONSENT_POLICIES } from "@/lib/legal/consent-policies";

const BETA_MODE =
  /^(1|true|yes)$/i.test(process.env.NEXT_PUBLIC_BETA_MODE?.trim() ?? "");
const ADSENSE_CLIENT = BETA_MODE
  ? ""
  : process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";

export interface CookieConsentValue {
  essential: true;
  ads: boolean;
  date: string;
}

function readConsent(): CookieConsentValue | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentValue>;
    if (parsed.essential !== true) return null;
    return {
      essential: true,
      ads: parsed.ads === true,
      date: typeof parsed.date === "string" ? parsed.date : "",
    };
  } catch {
    return null;
  }
}

/** El margen absorbe el redondeo de píxeles al llegar al final. */
function atEnd(container: HTMLElement | null): boolean {
  if (!container) return false;
  return (
    container.scrollHeight - container.scrollTop - container.clientHeight <= 16
  );
}

export function CookieNotice() {
  const t = useT();
  const locale = useLocale();
  const policies = CONSENT_POLICIES[locale] ?? CONSENT_POLICIES.es;
  const [visible, setVisible] = useState(false);
  const [hasChoice, setHasChoice] = useState(false);
  // El aviso tiene dos pasos: resumen y detalle de privacidad. El detalle no
  // se puede cerrar sin elegir una opción.
  const [detail, setDetail] = useState(false);
  // Los botones de decisión solo se activan al llegar al final del texto.
  const [readToEnd, setReadToEnd] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Se lee tras el primer pintado para no romper la hidratación: en el
    // servidor no hay localStorage. El retardo es imperceptible.
    const timer = window.setTimeout(() => {
      // Las versiones anteriores del aviso ya no valen: al renovarlo se pide
      // la decisión otra vez y se limpian las claves viejas.
      for (const legacy of LEGACY_CONSENT_KEYS) {
        try {
          window.localStorage.removeItem(legacy);
        } catch {
          // Si el almacenamiento está bloqueado no hay nada que limpiar.
        }
      }
      const stored = readConsent();
      setHasChoice(Boolean(stored));
      setDetail(false);
      setVisible(!stored);
    }, 60);
    const open = () => {
      setHasChoice(Boolean(readConsent()));
      setDetail(false);
      setVisible(true);
    };
    window.addEventListener("oryon:open-cookie-preferences", open);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("oryon:open-cookie-preferences", open);
    };
  }, []);

  // Mientras el aviso está abierto no se puede desplazar la página de fondo.
  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  // Si el usuario se va a otra pestaña sin elegir, al volver se le recuerda.
  useEffect(() => {
    const reopen = () => {
      if (document.visibilityState !== "visible") return;
      const stored = readConsent();
      setHasChoice(Boolean(stored));
      if (!stored) setVisible(true);
    };
    document.addEventListener("visibilitychange", reopen);
    window.addEventListener("focus", reopen);
    return () => {
      document.removeEventListener("visibilitychange", reopen);
      window.removeEventListener("focus", reopen);
    };
  }, []);

  // Al abrir el detalle se empieza arriba y se comprueba si hace falta bajar.
  // Si el texto cabe entero en pantalla se da por leído.
  useEffect(() => {
    if (!detail) return;
    const container = scrollRef.current;
    if (container) {
      container.scrollTop = 0;
      container.focus({ preventScroll: true });
    }
    const update = () => setReadToEnd(atEnd(container));
    // La primera medida se hace tras pintar: así el alto real ya incluye el
    // texto completo y no se activa el botón por error.
    const frame = window.requestAnimationFrame(update);

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(update);
    if (observer) {
      if (container) observer.observe(container);
      if (textRef.current) observer.observe(textRef.current);
    }
    window.addEventListener("resize", update);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [detail]);

  function save(ads: boolean) {
    const value: CookieConsentValue = {
      essential: true,
      ads,
      date: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
    } catch {
      // Si el navegador bloquea el almacenamiento, se mantiene la elección
      // solo durante esta página.
    }
    window.dispatchEvent(
      new CustomEvent("oryon:consent-changed", { detail: value }),
    );
    setHasChoice(true);
    setDetail(false);
    setVisible(false);
  }

  /** Solo se permite cerrar sin elegir si ya hay una decisión guardada. */
  function close() {
    if (!hasChoice) return;
    setDetail(false);
    setVisible(false);
  }

  if (!visible) return null;

  const decisionButton = (ads: boolean) => (
    <button
      key={ads ? "ads" : "essential"}
      type="button"
      onClick={() => save(ads)}
      disabled={!readToEnd}
      className={
        ads
          ? "rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-accent"
          : "rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-line disabled:hover:text-ink"
      }
    >
      {ads ? t("Aceptar anuncios") : ADSENSE_CLIENT ? t("Solo esenciales") : t("Entendido")}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-title"
        aria-describedby={detail ? undefined : "cookie-description"}
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-2xl"
      >
        <div className="h-1 w-full shrink-0 bg-accent" />

        {detail ? (
          <>
            <div className="shrink-0 border-b border-line/70 px-5 pb-3 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-accent">
                    {t("Privacidad")}
                  </p>
                  <h2
                    id="cookie-title"
                    className="mt-1 font-display text-[19px] leading-tight text-ink"
                  >
                    {t("Privacidad y cookies")}
                  </h2>
                </div>
                {hasChoice && (
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t("Cerrar")}
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-muted transition hover:border-accent/40 hover:text-accent"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    >
                      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </div>
              {locale !== "es" && (
                <p className="mt-2 text-[10px] leading-relaxed text-muted">
                  {t("El texto vinculante está en español.")}
                </p>
              )}
            </div>

            <div
              ref={scrollRef}
              onScroll={() => setReadToEnd(atEnd(scrollRef.current))}
              tabIndex={0}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 outline-none focus-visible:ring-1 focus-visible:ring-accent/40"
            >
              <div ref={textRef}>
                <p className="text-[11px] leading-relaxed text-muted">
                  {t(
                    "Responsable: Hugo Losilla (Oryon, España). Contacto: oryon.help@outlook.com",
                  )}
                </p>

                {policies.map((doc, docIndex) => (
                  <section
                    key={doc.title}
                    className={
                      docIndex === 0
                        ? "mt-5"
                        : "mt-6 border-t border-line/70 pt-5"
                    }
                  >
                    <h3 className="font-display text-[15px] leading-tight text-ink">
                      {doc.title}
                    </h3>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                      {doc.intro}
                    </p>
                    {doc.sections.map((section) => (
                      <div key={section.title} className="mt-4">
                        <h4 className="text-[11px] font-medium text-ink">
                          {section.title}
                        </h4>
                        {section.paragraphs?.map((paragraph) => (
                          <p
                            key={paragraph}
                            className="mt-1.5 text-[11px] leading-relaxed text-muted"
                          >
                            {paragraph}
                          </p>
                        ))}
                        {section.bullets && (
                          <ul className="mt-1.5 flex flex-col gap-1.5 text-[11px] leading-relaxed text-muted">
                            {section.bullets.map((item) => (
                              <li key={item} className="flex gap-2">
                                <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {section.table && (
                          <div className="mt-2 overflow-x-auto">
                            <table className="w-full min-w-[420px] text-left text-[10.5px]">
                              <thead className="border-b border-line font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                                <tr>
                                  <th className="py-1.5 pr-2 font-normal">
                                    Cookie
                                  </th>
                                  <th className="py-1.5 pr-2 font-normal">
                                    {t("Para qué")}
                                  </th>
                                  <th className="py-1.5 pr-2 font-normal">
                                    {t("Duración")}
                                  </th>
                                  <th className="py-1.5 font-normal">
                                    {t("Tipo")}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-line/60">
                                {section.table.map((row) => (
                                  <tr key={row.name}>
                                    <td className="py-1.5 pr-2 font-mono text-[9.5px] text-ink/85">
                                      {row.name}
                                    </td>
                                    <td className="py-1.5 pr-2 text-muted">
                                      {row.purpose}
                                    </td>
                                    <td className="py-1.5 pr-2 text-muted">
                                      {row.duration}
                                    </td>
                                    <td className="py-1.5 text-muted">
                                      {row.type}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ))}
                  </section>
                ))}

                <div className="mt-5 flex flex-col gap-1.5 text-[11px]">
                  <Link
                    href="/legal/cookies"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-accent hover:underline"
                  >
                    {t("Leer la política completa")}
                  </Link>
                  <Link
                    href="/legal/privacidad"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-accent hover:underline"
                  >
                    {t("Política de privacidad")}
                  </Link>
                </div>

                <p className="mt-5 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2.5 text-center text-[10px] text-muted">
                  {t("Fin de las políticas.")}
                </p>
              </div>
            </div>

            <div className="shrink-0 border-t border-line/70 bg-surface-2/40 px-5 py-4">
              <p
                aria-live="polite"
                className="mb-3 text-[10px] leading-relaxed text-muted"
              >
                {readToEnd
                  ? t("Elige una opción para cerrar este aviso.")
                  : t("Desplázate hasta el final para continuar.")}
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
                {decisionButton(false)}
                {ADSENSE_CLIENT && decisionButton(true)}
              </div>
            </div>
          </>
        ) : (
          <div className="p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path
                    d="M21 12.8A8.5 8.5 0 1 1 11.2 3a3.2 3.2 0 0 0 4 4 3.2 3.2 0 0 0 4 4 3.2 3.2 0 0 0 1.8 1.8Z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="8.5" cy="10" r=".8" fill="currentColor" />
                  <circle cx="12" cy="15" r=".8" fill="currentColor" />
                  <circle cx="7" cy="15.5" r=".8" fill="currentColor" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="cookie-title"
                  className="font-display text-[19px] leading-tight text-ink"
                >
                  {t("Preferencias de cookies")}
                </h2>
                <p
                  id="cookie-description"
                  className="mt-2 text-[12px] leading-relaxed text-muted"
                >
                  {ADSENSE_CLIENT
                    ? t(
                        "Usamos cookies esenciales para la sesión y el idioma. Si aceptas, Google AdSense puede usar cookies publicitarias y datos para mostrarte anuncios. Puedes cambiar tu elección cuando quieras.",
                      )
                    : t(
                        "Solo usamos cookies esenciales para la sesión y el idioma. Sin publicidad ni analítica de terceros.",
                      )}
                  {hasChoice
                    ? ` · ${t("Puedes cambiarlo desde el footer")}`
                    : ""}
                </p>
              </div>
              {hasChoice && (
                <button
                  type="button"
                  onClick={close}
                  aria-label={t("Cerrar")}
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-muted transition hover:border-accent/40 hover:text-accent"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setReadToEnd(false);
                setDetail(true);
              }}
              className="mt-4 flex w-full items-center justify-between rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2.5 text-left text-[11px] font-medium text-accent transition hover:border-accent/40"
            >
              {t("Más información")}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path
                  d="M9 6l6 6-6 6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              {ADSENSE_CLIENT && (
                <Link
                  href="/legal/cookies"
                  className="rounded-full px-3 py-2 text-center text-[11px] text-muted transition hover:text-accent"
                >
                  {t("Preferencias")}
                </Link>
              )}
              <button
                type="button"
                onClick={() => save(false)}
                className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {ADSENSE_CLIENT ? t("Solo esenciales") : t("Entendido")}
              </button>
              {ADSENSE_CLIENT && (
                <button
                  type="button"
                  onClick={() => save(true)}
                  className="rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90"
                >
                  {t("Aceptar anuncios")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
