import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CopyTextButton } from "@/components/CopyTextButton";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import {
  desktopReleasesUrl,
  formatSize,
  getDesktopReleaseHistory,
  getLatestDesktopRelease,
  type DesktopReleaseNote,
} from "@/lib/desktop/download";
import { DESKTOP_REQUIREMENTS, DESKTOP_WHATS_NEW } from "@/lib/desktop/notes";
import { formatDate, formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { seoMetadata } from "@/lib/seo/metadata";

// La versión publicada se consulta en la petición; esta página no prioriza
// la navegación instantánea.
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
  await connection();
  const t = await getT();
  const [latest, history] = await Promise.all([
    getLatestDesktopRelease(),
    getDesktopReleaseHistory(),
  ]);
  const releasesUrl = desktopReleasesUrl();
  const latestHistory = latest
    ? history.find((entry) => entry.version === latest.version) ?? null
    : null;
  const latestHtmlUrl = latestHistory?.htmlUrl || releasesUrl;
  const publishedAt = parseDate(latestHistory?.publishedAt ?? "");
  const releaseNotes = latestHistory?.body?.trim() ?? "";

  const historyRows: DesktopReleaseNote[] = [...history];
  if (latest && !historyRows.some((entry) => entry.version === latest.version)) {
    historyRows.unshift({
      version: latest.version,
      name: `Oryon ${latest.version}`,
      publishedAt: "",
      body: "",
      htmlUrl: releasesUrl,
      installerUrl: latest.installerUrl,
      sizeBytes: latest.sizeBytes,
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
        </header>

        <section className="card-shadow-sm mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-7">
          {latest ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
                    {t("Última versión")}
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
                <a
                  href={latestHtmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
                >
                  {t("Ver release en GitHub")}
                </a>
                <Link
                  href="/docs"
                  className="text-[11px] text-muted transition hover:text-accent"
                >
                  {t("Documentación y requisitos técnicos")} →
                </Link>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-muted">
                {t(
                  "Si Windows SmartScreen avisa, elige «Más información» → «Ejecutar de todas formas». El instalador todavía no está firmado.",
                )}
              </p>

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
                      "Compara este valor con el que publica el release antes de ejecutar el instalador.",
                    )}
                  </p>
                </details>
              ) : (
                <p className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2 text-[10.5px] leading-relaxed text-muted">
                  {t(
                    "Este release no publica el SHA-512 en latest.yml. Revisa el checksum en la página de releases de GitHub.",
                  )}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="font-display text-[24px] text-ink">
                {t("Todavía no hay una versión publicada")}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                {t(
                  "Cuando publiques un release con `npm run desktop:publish`, esta página mostrará automáticamente la versión y el instalador nuevos.",
                )}
              </p>
              <a
                href={releasesUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Abrir la página de releases")}
              </a>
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
            {releaseNotes && (
              <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/60">
                {t("Notas leídas del release de GitHub")}
              </p>
            )}
          </article>
        </section>

        <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Historial de versiones")}
            </h2>
            <a
              href={releasesUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[10px] uppercase tracking-[0.1em] text-accent hover:underline"
            >
              {t("Todos los releases")} →
            </a>
          </header>

          {historyRows.length === 0 ? (
            <p className="px-5 py-6 text-[12px] leading-relaxed text-muted">
              {t(
                "No se pudo consultar el historial de GitHub en este momento. Puedes verlo directamente en la página de releases.",
              )}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[11px]">
                <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-normal">{t("Versión")}</th>
                    <th className="px-5 py-2.5 font-normal">{t("Fecha")}</th>
                    <th className="px-5 py-2.5 text-right font-normal">{t("Tamaño")}</th>
                    <th className="px-5 py-2.5 font-normal">{t("Descarga")}</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {historyRows.map((release) => {
                    const date = parseDate(release.publishedAt);
                    const installer =
                      release.installerUrl ||
                      (release.version === latest?.version
                        ? latest.installerUrl
                        : "");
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
                          {installer ? (
                            <a
                              href={installer}
                              download
                              className="text-accent hover:underline"
                            >
                              {t("Descargar")}
                            </a>
                          ) : (
                            <a
                              href={release.htmlUrl || releasesUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-muted hover:text-accent"
                            >
                              {t("Ver assets")}
                            </a>
                          )}
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          <a
                            href={release.htmlUrl || releasesUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-muted hover:text-accent"
                          >
                            {t("notas")} →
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
                "No hace falta instalar nada: el laboratorio y la demo funcionan en el navegador.",
              )}
            </p>
            <Link
              href="/#demo"
              className="mt-3 inline-block font-mono text-[10px] uppercase tracking-[0.14em] text-accent hover:underline"
            >
              {t("Probar la demo")} →
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
