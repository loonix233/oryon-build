import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Nav } from "@/components/Nav";
import { getT } from "@/lib/i18n/server";
import {
  desktopReleasesUrl,
  formatSize,
  getLatestDesktopRelease,
} from "@/lib/desktop/download";

// La versión publicada se consulta en la petición; esta página no prioriza
// la navegación instantánea.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Descargar Oryon para Windows"),
    description: t(
      "Descarga la última versión de Oryon para Windows. La app se actualiza sola cuando publicas un release nuevo.",
    ),
  };
}

export default async function DownloadPage() {
  // La versión publicada cambia con el tiempo y se consulta a GitHub: se
  // resuelve en la petición, nunca durante el prerender del armazón.
  await connection();
  const t = await getT();
  const release = await getLatestDesktopRelease();
  const releasesUrl = desktopReleasesUrl();
  const size = release ? formatSize(release.sizeBytes) : "";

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
              "La app de escritorio ejecuta el servidor en tu PC, guarda la base SQLite en local y conecta con MetaTrader 5. Se actualiza sola cuando hay una versión nueva.",
            )}
          </p>
        </header>

        <section className="card-shadow-sm mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-7">
          {release ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
                    {t("Última versión")}
                  </p>
                  <p className="mt-1 font-display text-[28px] leading-none text-ink">
                    v{release.version}
                  </p>
                </div>
                <p className="font-mono text-[10px] text-muted/70">
                  Windows x64 · NSIS{size ? ` · ${size}` : ""}
                </p>
              </div>

              <a
                href={release.installerUrl}
                className="mt-5 inline-flex rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Descargar instalador (.exe)")}
              </a>

              <p className="mt-3 text-[11px] leading-relaxed text-muted">
                {t(
                  "Si Windows SmartScreen avisa, elige «Más información» → «Ejecutar de todas formas». El instalador todavía no está firmado.",
                )}
              </p>

              {release.sha512 && (
                <details className="mt-4 rounded-lg border border-line bg-surface-2/40 px-3 py-2">
                  <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-muted/70">
                    {t("Verificar descarga (SHA-512)")}
                  </summary>
                  <code className="mt-2 block break-all font-mono text-[9.5px] leading-relaxed text-muted">
                    {release.sha512}
                  </code>
                </details>
              )}

              <p className="mt-4 text-[11px] leading-relaxed text-muted">
                {t(
                  "La app comprueba actualizaciones al arrancar y descarga la nueva versión en segundo plano. Si eliges «Más tarde», se instala al cerrar.",
                )}{" "}
                <a
                  href={releasesUrl}
                  className="text-accent hover:underline"
                  rel="noreferrer"
                >
                  {t("Ver todas las versiones")}
                </a>
              </p>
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
                className="mt-5 inline-flex rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Abrir la página de releases")}
              </a>
            </>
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
                "No hace falta instalar nada: el laboratorio y el asistente funcionan en el navegador.",
              )}
            </p>
            <Link
              href="/empezar"
              className="mt-3 inline-block font-mono text-[10px] uppercase tracking-[0.14em] text-accent hover:underline"
            >
              {t("Empezar en 5 pasos")} →
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
