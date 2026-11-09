export const instant = false;

import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { getSessionUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Empezar en 5 pasos"),
    description: t(
      "Elige una plantilla, mercado, temporalidad y riesgo. Ejecuta un backtest y entiende el resultado antes de guardar la estrategia.",
    ),
  };
}

export default async function StartPage() {
  const t = await getT();
  const user = await getSessionUser();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("Asistente")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Empezar en 5 pasos")}
            </h1>
          </div>
          <p className="max-w-sm text-[12px] leading-[1.75] text-muted">
            {t(
              "Elige una plantilla, mercado, temporalidad y riesgo. Al final ejecutas un backtest y ves una explicación en lenguaje llano. Sin cuenta.",
            )}
          </p>
        </header>

        <OnboardingWizard authenticated={Boolean(user)} />

        <p className="mt-6 text-[11px] leading-relaxed text-muted/70">
          {t(
            "Un backtest mide el pasado con costes estimados. No es una promesa de rentabilidad. Antes de operar en real, pásalo por demo.",
          )}
        </p>
      </main>
    </>
  );
}
