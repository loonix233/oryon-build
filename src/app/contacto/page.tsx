import { Nav } from "@/components/Nav";
import { ContactForm } from "@/components/ContactForm";
import { getT } from "@/lib/i18n/server";
import { LEGAL } from "@/lib/legal/config";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Contacto") };
}

export default async function ContactoPage() {
  const t = await getT();

  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("atención 24 h")}
            </p>
            <h1 className="mt-3 font-display text-[clamp(40px,7vw,72px)] leading-[0.95] tracking-tight text-ink">
              {t("Contacto")}
            </h1>
            <p className="mt-4 max-w-2xl text-[14px] leading-[1.9] text-muted">
              {t(
                "¿Tienes un problema, una duda o una sugerencia? Cuéntamelo con el formulario y te responderé lo antes posible. También puedes escribirme directamente por correo.",
              )}
            </p>
          </div>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <ContactForm />

          <aside className="flex flex-col gap-4">
            <section className="rounded-xl border border-line bg-surface px-5 py-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-accent">
                {t("antes de escribir")}
              </p>
              <h2 className="mt-2 font-display text-[20px] tracking-tight text-ink">
                {t("Ayúdame a ayudarte")}
              </h2>
              <ul className="mt-4 flex flex-col gap-3 text-[12px] leading-relaxed text-muted">
                <li className="flex gap-2.5">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {t("Indica el activo, la estrategia o la pantalla donde ocurre.")}
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {t("Si es un error, explica qué esperabas y qué viste.")}
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {t("No envíes contraseñas, tokens ni códigos de verificación.")}
                </li>
              </ul>
            </section>

            <section className="rounded-xl border border-line bg-surface px-5 py-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-accent">
                {t("tiempos")}
              </p>
              <h2 className="mt-2 font-display text-[20px] tracking-tight text-ink">
                {t("Cuándo respondo")}
              </h2>
              <dl className="mt-4 flex flex-col gap-3 text-[12px]">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{t("Soporte técnico")}</dt>
                  <dd className="font-mono text-[10px] text-ink">{t("≤ 24 h")}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{t("Cuenta y acceso")}</dt>
                  <dd className="font-mono text-[10px] text-ink">{t("≤ 48 h")}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{t("Ideas y sugerencias")}</dt>
                  <dd className="font-mono text-[10px] text-ink">
                    {t("cuando pueda")}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 border-t border-line pt-3 text-[10.5px] leading-relaxed text-muted/70">
                {t("Los tiempos son orientativos y no incluyen fines de semana.")}
              </p>
            </section>

            <section className="rounded-xl border border-line bg-surface px-5 py-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-accent">
                {t("correo directo")}
              </p>
              <h2 className="mt-2 font-display text-[20px] tracking-tight text-ink">
                {t("Sin formulario")}
              </h2>
              <p className="mt-3 text-[12px] leading-relaxed text-muted">
                {t("Si prefieres el correo de siempre, escribe a:")}
              </p>
              <a
                href={`mailto:${LEGAL.email}`}
                className="mt-2 inline-block break-all font-mono text-[11px] text-accent transition hover:underline"
              >
                {LEGAL.email}
              </a>
              <p className="mt-3 text-[10.5px] leading-relaxed text-muted/70">
                {t(
                  "Llega a la misma bandeja que el formulario. Para adjuntar capturas o registros, el correo es la mejor opción.",
                )}
              </p>
            </section>

            <section className="rounded-xl border border-line bg-paper/50 px-5 py-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted/70">
                {t("privacidad")}
              </p>
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                {t(
                  "Tus datos se usan solo para responderte. El formulario guarda el mensaje en tu instalación y lo envía por correo al destinatario configurado. No hay publicidad ni cesión a terceros.",
                )}
              </p>
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
