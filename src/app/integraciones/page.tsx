import { IntegrationManager } from "@/components/IntegrationManager";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { planGate } from "@/components/PlanGate";
import { requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { listIntegrations } from "@/lib/integrations/store";

export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Integraciones") };
}

export default async function IntegrationsPage() {
  const t = await getT();
  const user = await requireUser();
  const gate = await planGate(user.id, "integrations");
  if (gate) return gate;
  const integrations = await listIntegrations(user.id);

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="mb-8 border-b border-line pb-6">
          <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            <span className="h-px w-6 bg-accent/40" />
            {t("integraciones")}
          </p>
          <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
            {t("Conecta las señales, no el dinero")}
          </h1>
          <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
            {t(
              "TradingView entra por webhook. Binance y Bybit se conectan en modo de solo lectura para consultar la cuenta. La ejecución real sigue pasando por MT5 y sus límites.",
            )}
          </p>
        </header>

        <PageHelp
          title={t("Qué hace cada integración")}
          intro={t(
            "Las credenciales se guardan cifradas y nunca se devuelven al navegador. El webhook de TradingView no ejecuta órdenes: crea una señal revisable.",
          )}
          items={[
            {
              title: t("TradingView"),
              body: t(
                "Cada conexión tiene una URL secreta. Si se filtra, elimínala y crea otra.",
              ),
            },
            {
              title: t("Binance / Bybit"),
              body: t(
                "Usa claves de solo lectura. La prueba consulta la cuenta y confirma que la firma funciona.",
              ),
            },
            {
              title: t("cTrader"),
              body: t(
                "La configuración OAuth se guarda, pero el flujo completo queda pendiente de una fase posterior.",
              ),
            },
            {
              title: t("Seguridad"),
              body: t(
                "No se guardan contraseñas de bróker. Los secretos van cifrados con la misma clave que las credenciales de IA.",
              ),
            },
          ]}
          note={t(
            "Ninguna integración omite la parada global ni los límites de riesgo de Oryon.",
          )}
        />

        <IntegrationManager initial={integrations} />
      </main>
    </>
  );
}
