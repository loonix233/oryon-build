import { Nav } from "@/components/Nav";
import {
  PriceAlertsPanel,
  type AlertView,
} from "@/components/PriceAlertsPanel";
import { listPriceAlerts } from "@/lib/alerts/price-alerts";
import { requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { toNumberOrNull } from "@/lib/money";

export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Alertas de precio") };
}

export default async function PriceAlertsPage() {
  const t = await getT();
  const user = await requireUser();
  const alerts = await listPriceAlerts(user.id);

  const initialAlerts: AlertView[] = alerts.map((alert) => ({
    id: alert.id,
    email: alert.email,
    symbol: alert.symbol,
    market: alert.market,
    direction: alert.direction,
    entry: toNumberOrNull(alert.entry),
    takeProfit: toNumberOrNull(alert.takeProfit),
    stopLoss: toNumberOrNull(alert.stopLoss),
    status: alert.status,
    lastPrice: toNumberOrNull(alert.lastPrice),
    lastCheckedAt: alert.lastCheckedAt
      ? alert.lastCheckedAt.toISOString()
      : null,
    triggeredAt: alert.triggeredAt ? alert.triggeredAt.toISOString() : null,
    triggeredKind: alert.triggeredKind,
    lastError: alert.lastError,
    createdAt: alert.createdAt.toISOString(),
  }));

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 border-b border-line pb-6">
          <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            <span className="h-px w-6 bg-accent/40" />
            {t("Avisos")}
          </p>
          <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
            {t("Alertas de precio")}
          </h1>
          <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
            {t(
              "Te enviamos un correo cuando el precio alcanza tu take profit o tu stop loss. Se comprueba al pulsar «Comprobar ahora» o desde el cron.",
            )}
          </p>
        </header>

        <PriceAlertsPanel
          initialAlerts={initialAlerts}
          accountEmail={user.email}
        />
      </main>
    </>
  );
}
