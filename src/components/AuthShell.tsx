import Image from "next/image";
import type { ReactNode } from "react";
import { getT } from "@/lib/i18n/server";

/**
 * Marco editorial compartido por las pantallas de acceso. Sin Nav: aquí no hay
 * sesión todavía y no queremos ofrecer enlaces a zonas privadas.
 */
export async function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  const t = await getT();

  return (
    <main className="hero-glow flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-6">
        <Image
          src="/icon-192.png"
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 rounded-full"
          priority
        />
        <span className="font-display text-[28px] leading-none tracking-tight text-ink">
          Oryon
        </span>
        <span className="h-3.5 w-px bg-line" />
        <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
          {t("estrategias · backtest · MT5")}
        </span>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-16 px-6 pb-16 pt-4 lg:grid-cols-[1.02fr_0.98fr]">
        <section className="hidden lg:block">
          <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            <span className="h-px w-7 bg-accent/40" />
            {t("espacio privado")}
          </p>
          <h2 className="mt-7 max-w-lg text-balance font-display text-[52px] leading-[0.98] tracking-[-0.02em] text-ink">
            {t("Tus estrategias.")}
            <br />
            <span className="italic text-accent">{t("Tus datos.")}</span>{" "}
            {t("Nadie más.")}
          </h2>
          <p className="mt-6 max-w-md text-[14px] leading-[1.8] text-muted">
            {t(
              "Oryon guarda cada versión y cada backtest en tu cuenta. El laboratorio puedes probarlo sin cuenta; guardar, la IA y operar piden sesión.",
            )}
          </p>

          <dl className="mt-10 grid max-w-md grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line/70">
            {[
              { term: t("versiones"), detail: t("inmutables") },
              { term: t("sesión"), detail: t("en servidor") },
              { term: "MT5", detail: t("solo en local") },
            ].map((item) => (
              <div key={item.term} className="bg-surface px-4 py-3.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70">
                  {item.term}
                </dt>
                <dd className="mt-1 text-[12px] text-ink/80">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="card-shadow rounded-2xl border border-line bg-surface p-7 sm:p-8">
            <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-accent">
              {eyebrow}
            </p>
            <h1 className="mt-3 font-display text-[34px] leading-none tracking-tight text-ink">
              {title}
            </h1>
            <p className="mt-3 text-[13px] leading-[1.7] text-muted">
              {subtitle}
            </p>
            <div className="mt-7">{children}</div>
          </div>
          <p className="mt-5 text-center text-[11.5px] leading-relaxed text-muted">
            {footer}
          </p>
        </section>
      </div>
    </main>
  );
}
