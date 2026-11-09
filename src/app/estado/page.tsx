import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { CHANGELOG } from "@/lib/trust/changelog";
import { getServiceStatus, type ComponentStatus } from "@/lib/trust/status";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seoMetadata({
    path: "/estado",
    title: t("Estado del servicio"),
    description: t(
      "Estado en tiempo real de la web, la base de datos y los proveedores de datos de Oryon. Changelog de producto y últimos cambios.",
    ),
    eyebrow: "estado",
  });
}

function statusLabel(status: ComponentStatus, t: (key: string) => string): string {
  if (status === "operational") return t("operativo");
  if (status === "degraded") return t("degradado");
  if (status === "down") return t("caído");
  return t("local");
}

function statusClass(status: ComponentStatus): string {
  if (status === "operational") return "border-up/40 bg-up/10 text-up";
  if (status === "degraded") return "border-accent-2/40 bg-accent-2/10 text-accent-2";
  if (status === "down") return "border-down/40 bg-down/10 text-down";
  return "border-line bg-surface-2 text-muted";
}

export default async function StatusPage() {
  await connection();
  const t = await getT();
  const status = await getServiceStatus();
  const overallClass =
    status.overall === "operational"
      ? "border-up/30 bg-up/[0.05] text-up"
      : status.overall === "degraded"
        ? "border-accent-2/30 bg-accent-2/[0.05] text-accent-2"
        : "border-down/30 bg-down/[0.05] text-down";

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("estado")}
          </p>
          <h1 className="mt-3 font-display text-[40px] leading-none tracking-tight text-ink">
            {t("Estado del servicio")}
          </h1>
          <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
            {t(
              "Comprobación en vivo de los componentes que dependen del servidor. La ejecución local y MetaTrader 5 corren en tu PC y se consultan desde Piloto.",
            )}
          </p>
        </header>

        <section className={`mt-6 rounded-2xl border px-5 py-4 ${overallClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em]">
                {t("estado global")}
              </p>
              <p className="mt-1 font-display text-[26px]">
                {statusLabel(status.overall, t)}
              </p>
            </div>
            <div className="text-right font-mono text-[10px] opacity-80">
              <p>{formatDateTime(new Date(status.checkedAt))}</p>
              <p>
                {status.durationMs} ms ·{" "}
                <Link href="/api/status" className="underline">
                  API
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="mt-5 grid gap-3 sm:grid-cols-2">
          {status.components.map((component) => (
            <article
              key={component.id}
              className="rounded-xl border border-line bg-surface px-4 py-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[13px] font-medium text-ink">
                  {t(component.name)}
                </h2>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] ${statusClass(
                    component.status,
                  )}`}
                >
                  {statusLabel(component.status, t)}
                </span>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                {component.detail}
              </p>
              {component.latencyMs !== null && (
                <p className="mt-1 font-mono text-[9.5px] text-muted/60">
                  {component.latencyMs} ms
                </p>
              )}
            </article>
          ))}
        </section>

        <p className="mt-4 text-[11px] leading-relaxed text-muted/70">
          {t(
            "Un estado «degradado» en proveedores de datos no significa que Oryon esté caído: puede que Binance o Yahoo no respondan desde este servidor. El laboratorio avisa y puede usar datos sintéticos.",
          )}
        </p>

        <section className="mt-10">
          <div className="flex items-baseline justify-between gap-2 border-b border-line pb-3">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("changelog")}
            </h2>
            <span className="font-mono text-[10px] text-muted/60">
              {CHANGELOG.length} {t("entradas")}
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {CHANGELOG.map((entry) => (
              <article
                key={`${entry.date}-${entry.title}`}
                className="rounded-xl border border-line bg-surface p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
                      {entry.date} · {t(entry.tag)}
                    </p>
                    <h3 className="mt-1 font-display text-[22px] leading-tight text-ink">
                      {t(entry.title)}
                    </h3>
                  </div>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">
                  {t(entry.summary)}
                </p>
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11.5px] leading-relaxed text-muted">
                  {entry.changes.map((change) => (
                    <li key={change}>{t(change)}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <div className="mt-8 flex flex-wrap gap-2">
          <Link
            href="/confianza"
            className="rounded-full border border-line px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Metodología y confianza")}
          </Link>
          <Link
            href="/seguridad"
            className="rounded-full border border-line px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Seguridad")}
          </Link>
          <Link
            href="/docs"
            className="rounded-full border border-line px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Documentación / API")}
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
