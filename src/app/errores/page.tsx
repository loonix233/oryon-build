import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { requireUser, type SessionUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/db";
import { listRecentErrors } from "@/lib/observability/error-store";

export const instant = false;

/**
 * Solo el operador ve esta página: el correo configurado como contacto del
 * proyecto (`ORYON_CONTACT_TO`) y nadie más. En la app de escritorio, donde no
 * hay esa variable, la ve la cuenta de la instalación.
 */
/** Correos con acceso a esta página: `ORYON_ADMIN_EMAILS` o el contacto legal. */
function operatorEmails(): string[] {
  const raw = [
    process.env.ORYON_ADMIN_EMAILS ?? "",
    process.env.ORYON_CONTACT_TO ?? "",
    process.env.ORYON_LEGAL_EMAIL ?? "",
  ]
    .join(",")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(raw)];
}

function isOperator(user: SessionUser): Promise<boolean> | boolean {
  const emails = operatorEmails();
  const email = user.email.trim().toLowerCase();
  if (emails.includes(email)) return true;

  // Sin correo configurado (app de escritorio) la ve la cuenta de la instalación.
  if (emails.length === 0) return process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

  // La cuenta más antigua es la del operador, aunque use otro correo para
  // entrar que el de contacto público.
  return prisma.user
    .findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } })
    .then((first) => first?.id === user.id)
    .catch(() => false);
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  // Página interna: no se indexa ni se comparte.
  return {
    title: t("Errores del servidor"),
    robots: { index: false, follow: false },
  };
}

export default async function ErrorsPage() {
  await connection();
  const user = await requireUser();
  if (!isOperator(user)) notFound();

  const t = await getT();
  const errors = await listRecentErrors();
  const total = errors.reduce((sum, row) => sum + row.count, 0);

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("errores")}
          </p>
          <h1 className="mt-3 font-display text-[40px] leading-none tracking-tight text-ink">
            {t("Errores del servidor")}
          </h1>
          <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
            {t(
              "Cada fila agrupa el mismo fallo. Se guarda el mensaje sin rutas ni correos, la ruta que falló y cuántas veces ha ocurrido. El aviso por correo llega la primera vez.",
            )}
          </p>
        </header>

        <section className="mt-6 rounded-2xl border border-line bg-surface-2 px-5 py-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
            {t("resumen")}
          </p>
          <p className="mt-1 font-display text-[26px] text-ink">
            {errors.length} {t("tipos")} · {total} {t("eventos")}
          </p>
        </section>

        {errors.length === 0 ? (
          <p className="mt-8 text-[13px] text-muted">
            {t("Sin errores registrados. Buena señal.")}
          </p>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="bg-surface-2 font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
                <tr>
                  <th className="px-4 py-3">{t("última vez")}</th>
                  <th className="px-4 py-3">{t("ruta")}</th>
                  <th className="px-4 py-3">{t("mensaje")}</th>
                  <th className="px-4 py-3 text-right">{t("veces")}</th>
                </tr>
              </thead>
              <tbody>
                {errors.map((row) => (
                  <tr key={row.id} className="border-t border-line align-top">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-muted">
                      {formatDateTime(row.lastSeenAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-ink">
                      {row.method ? `${row.method} ` : ""}
                      {row.path || "—"}
                    </td>
                    <td className="px-4 py-3 text-ink">
                      {row.message}
                      {row.count > 1 ? (
                        <span className="mt-1 block font-mono text-[9px] text-muted">
                          {t("primera vez")}: {formatDateTime(row.firstSeenAt)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[11px] text-muted">
                      {row.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
