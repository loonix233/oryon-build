import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CopyTextButton } from "@/components/CopyTextButton";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getSessionUser } from "@/lib/auth/session";
import {
  formatSize,
  getDesktopReleaseHistory,
  getLatestDesktopRelease,
  type DesktopReleaseNote,
} from "@/lib/desktop/download";
import { DESKTOP_REQUIREMENTS, DESKTOP_WHATS_NEW } from "@/lib/desktop/notes";
import { formatDate, formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seoMetadata({
    path: "/descargar",
    title: t("Descargar Oryon para Windows"),
    description: t(
      "Descarga la última versión de Oryon para Windows, revisa el checksum, los requisitos y el historial de versiones.",
    ),
    eyebrow: "descargar",
  });
}

function parseDate(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export default async function DownloadPage() {
  // La versión publicada se consulta en cada petición: nada de congelarla en
  // el prerender.
  await connection();

  // La app se puede descargar con cualquier cuenta registrada. El uso de la
  // app tiene un límite diario propio (backtests e IA).
  const user = await getSessionUser();
  const t = await getT();

  if (!user) {
    return (
      <>
        <Nav />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
          <div className="card-shadow rounded-2xl border border-line bg-surface p-8 text-center sm:p-12">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
              {t("App de escritorio")}
            </p>
            <h1 className="mt-4 font-display text-[clamp(30px,5vw,44px)] leading-tight tracking-tight text-ink">
              {t("Inicia sesión para descargar Oryon")}
            </h1>
            <p className="mx-auto mt-4 max-w-md text-[13px] leading-[1.8] text-muted">
              {t(
                "La app es gratuita con un límite diario. Entra con tu cuenta para descargar el instalador.",
              )}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login?next=/descargar"
                className="rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Iniciar sesión")}
              </Link>
              <Link
                href="/register?next=/descargar"
                className="rounded-full border border-line bg-surface px-6 py-2.5 text-[13px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Crear una cuenta")}
              </Link>
            </div>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const [latest, history] = await Promise.all([
    getLatestDesktopRelease(),
    getDesktopReleaseHistory(),
  ]);
  const publishedAt = parseDate(history[0]?.publishedAt ?? "");
  const releaseNotes = history[0]?.body?.trim() ?? "";

  const historyRows: DesktopReleaseNote[] = history;
  if (latest && !historyRows.some((entry) => entry.version === latest.version)) {
    historyRows.unshift({
      version: latest.version,
      name: `Oryon ${latest.version}`,
      publishedAt: "",
      body: "",
      installerUrl: latest.installerUrl,
      sizeBytes: latest.sizeBytes,
      sha512: latest.sha512,
      isLatest: true,
    });
  }

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            <span className="h-px w-6 bg-accent/40" />
            {t("App de escritorio")}
          </p>
          <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
            {t("Descargar Oryon para Windows")}
          </h1>
          <p className="mt-4 max-w-xl text-[13px] leading-[1.8] text-muted">
            {t(
              "La app de escritorio ejecuta el servidor en tu PC, guarda la SQLite en local y conecta con MetaTrader 5. Se actualiza sola cuando hay una versión nueva.",
            )}
          </p>
          <p className="mt-3 max-w-xl rounded-lg border border-accent/25 bg-accent/[0.04] px-3 py-2 text-[11px] leading-relaxed text-muted">
            {t(
              "La app es gratuita con un límite diario de 1 backtest y 1 llamada de IA. Se renueva cada día.",
            )}
          </p>
        </header>

        <section className="card-shadow-sm mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-7">
          {latest ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
                    {t("última versión")}
                  </p>
                  <p className="mt-1 font-display text-[30px] leading-none text-ink">
                    v{latest.version}
                  </p>
                  <p className="mt-2 font-mono text-[10px] text-muted/70">
                    Windows x64 · NSIS
                    {formatSize(latest.sizeBytes)
                      ? ` · ${formatSize(latest.sizeBytes)}`
                      : ""}
                    {publishedAt ? ` · ${formatDate(publishedAt)}` : ""}
                  </p>
                </div>
                <a
                  href={latest.installerUrl}
                  download
                  className="rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
                >
                  {t("Descargar instalador (.exe)")}
                </a>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line/70 pt-4">
                <Link
                  href="/docs"
                  className="text-[11px] text-muted transition hover:text-accent"
                >
                  {t("Documentación y requisitos técnicos")} →
                </Link>
                <span className="text-[11px] text-muted/60">
                  {t("Descarga directa desde Oryon, sin intermediarios.")}
                </span>
              </div>

              {latest.sha512 ? (
                <details className="mt-4 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5">
                  <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-muted/70 marker:content-none">
                    {t("Verificar descarga (SHA-512)")}
                  </summary>
                  <div className="mt-2 flex flex-wrap items-start gap-2">
                    <code className="min-w-0 flex-1 break-all font-mono text-[9px] leading-relaxed text-muted">
                      {latest.sha512}
                    </code>
                    <CopyTextButton value={latest.sha512} />
                  </div>
                  <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
                    {t(
                      "Compara este valor con el que publicamos aquí antes de ejecutar el instalador.",
                    )}
                  </p>
                </details>
              ) : null}
            </>
          ) : (
            <>
              <p className="font-display text-[24px] text-ink">
                {t("Todavía no hay una versión publicada")}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                {t(
                  "En cuanto se publique un instalador con `npm run desktop:release`, esta página mostrará la versión y la descarga.",
                )}
              </p>
            </>
          )}
        </section>

        <section className="mt-4 grid gap-4 md:grid-cols-2">
          <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Requisitos")}
            </h2>
            <ul className="mt-3 space-y-1.5 text-[11.5px] leading-relaxed text-muted">
              {DESKTOP_REQUIREMENTS.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-2/70" />
                  {t(item)}
                </li>
              ))}
            </ul>
          </article>

          <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Qué hay nuevo")}
            </h2>
            {releaseNotes ? (
              <div className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-muted">
                {releaseNotes.slice(0, 2_000)}
              </div>
            ) : (
              <ul className="mt-3 space-y-1.5 text-[11.5px] leading-relaxed text-muted">
                {DESKTOP_WHATS_NEW.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-2/70" />
                    {t(item)}
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>

        <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Historial de versiones")}
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted/60">
              {historyRows.length} {t("versiones")}
            </span>
          </header>

          {historyRows.length === 0 ? (
            <p className="px-5 py-6 text-[12px] leading-relaxed text-muted">
              {t("Todavía no hay versiones anteriores.")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[11px]">
                <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-normal">{t("Versión")}</th>
                    <th className="px-5 py-2.5 font-normal">{t("Fecha")}</th>
                    <th className="px-5 py-2.5 text-right font-normal">
                      {t("Tamaño")}
                    </th>
                    <th className="px-5 py-2.5 font-normal">{t("Descarga")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {historyRows.map((release) => {
                    const date = parseDate(release.publishedAt);
                    return (
                      <tr key={release.version}>
                        <td className="px-5 py-2.5 text-ink/85">
                          v{release.version}{" "}
                          {release.version === latest?.version && (
                            <span className="ml-1 rounded-full border border-up/30 bg-up/5 px-1.5 py-0.5 text-[8px] uppercase tracking-[0.1em] text-up">
                              {t("actual")}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-2.5 text-muted">
                          {date ? formatDateTime(date) : "—"}
                        </td>
                        <td className="px-5 py-2.5 text-right text-muted">
                          {formatSize(release.sizeBytes) || "—"}
                        </td>
                        <td className="px-5 py-2.5">
                          <a
                            href={release.installerUrl}
                            download
                            className="text-accent hover:underline"
                          >
                            {t("Descargar")}
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
              {t("Qué incluye")}
            </p>
            <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-muted">
              <li>· {t("Servidor Next local y base SQLite en tu PC")}</li>
              <li>· {t("Puente automático con MetaTrader 5")}</li>
              <li>· {t("Auto-login y modo de un solo usuario")}</li>
              <li>· {t("Actualizaciones automáticas")}</li>
            </ul>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
              {t("¿Solo quieres probar?")}
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              {t(
                "Puedes usar el laboratorio en la web sin instalar nada. La app es para ejecutar en tu equipo y conectar con MT5.",
              )}
            </p>
            <Link
              href="/lab"
              className="mt-3 inline-block text-[12px] text-accent hover:underline"
            >
              {t("Abrir el laboratorio")} →
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
