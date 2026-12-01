import Link from "next/link";
import { Suspense } from "react";
import {
  BotPanel,
  type BotAccountView,
  type BotGroupView,
  type BotMarketOption,
  type BotStrategyOption,
} from "@/components/BotPanel";
import { Nav } from "@/components/Nav";
import { AppOnlySection } from "@/components/AppOnlySection";
import { Mt5Notice } from "@/components/Mt5Notice";
import { PairDevicePanel } from "@/components/PairDevicePanel";
import { RunnerPanel } from "@/components/RunnerPanel";
import { requireUser } from "@/lib/auth/session";
import { bridgeHealth, bridgeSymbols } from "@/lib/live/bridge";
import type { BridgeSymbol } from "@/lib/live/bridge";
import { ensureRuntime } from "@/lib/live/runtime";
import { dataSymbolFor, MARKET_UNIVERSE } from "@/lib/live/symbols";
import { listLiveDeployments } from "@/lib/persistence/live";
import { getStrategySummaries } from "@/lib/persistence/queries";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Piloto") };
}

/**
 * En la web no hay puente de MT5: el piloto se configura en remoto y lo
 * ejecuta el PC vinculado. Solo la app de escritorio habla con MT5 en local.
 */
const DESKTOP = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
const HOSTED = !DESKTOP;

export default async function BotPage() {
  const t = await getT();
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") {
    return <AppOnlySection title={t("Piloto")} path="/bot" />;
  }
  await requireUser();
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <Mt5Notice />
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("piloto automático")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Un robot, todos los mercados")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t("Elige cualquier estrategia guardada y los mercados que quieras vigilar. Oryon abre un despliegue por mercado, comparte las reglas y reparte el riesgo entre todos. Opera solo, siempre en demo.")}
            </p>
          </div>
          <Link
            href="/operar"
            className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
          >
            {t("Ver despliegues")}
          </Link>
        </header>

        {HOSTED ? <RunnerPanel /> : null}
        {DESKTOP && !HOSTED ? <PairDevicePanel /> : null}

        {HOSTED ? null : (
          <Suspense fallback={<BotSkeleton />}>
            <BotLoader />
          </Suspense>
        )}
      </main>
    </>
  );
}

async function BotLoader() {
  const user = await requireUser();
  // En la web no hay puente de MT5: el panel local no aplica.
  if (HOSTED) return null;
  await ensureRuntime();

  const [summaries, deployments, account, symbols] = await Promise.all([
    getStrategySummaries(user.id),
    listLiveDeployments(user.id),
    loadAccount(),
    loadSymbols(),
  ]);

  const strategies: BotStrategyOption[] = summaries
    .filter((strategy) => strategy.latestVersion)
    .map((strategy) => ({
      strategyId: strategy.id,
      versionId: strategy.latestVersion!.id,
      name: strategy.name,
      symbol: strategy.symbol,
      timeframe: strategy.timeframe,
      description: strategy.description,
    }));

  const markets = buildMarkets(symbols);

  const groups = new Map<string, BotGroupView>();
  const lastTicks = new Map<string, Date>();
  for (const deployment of deployments) {
    if (!deployment.botName) continue;
    const group =
      groups.get(deployment.botName) ??
      ({
        name: deployment.botName,
        symbols: [],
        running: 0,
        total: 0,
        openPositions: 0,
        closedPnl: 0,
        lastTickAt: null,
        lastError: "",
      } satisfies BotGroupView);
    if (!group.symbols.includes(deployment.symbol)) {
      group.symbols.push(deployment.symbol);
    }
    group.total += 1;
    if (deployment.status === "running") group.running += 1;
    group.openPositions += deployment.openOrders;
    group.closedPnl += deployment.closedPnl;
    if (!group.lastError && deployment.lastError) {
      group.lastError = deployment.lastError;
    }
    if (deployment.lastTickAt) {
      const previous = lastTicks.get(deployment.botName);
      if (!previous || deployment.lastTickAt > previous) {
        lastTicks.set(deployment.botName, deployment.lastTickAt);
      }
    }
    groups.set(deployment.botName, group);
  }

  for (const [name, date] of lastTicks) {
    const group = groups.get(name);
    if (group) group.lastTickAt = date.toISOString();
  }

  // El piloto en marcha va primero.
  const bots = [...groups.values()].sort((a, b) => b.running - a.running);

  return (
    <BotPanel
      strategies={strategies}
      markets={markets}
      bots={bots}
      account={account}
    />
  );
}

async function loadAccount(): Promise<BotAccountView> {
  try {
    const health = await Promise.race([
      bridgeHealth(),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("El puente tardó demasiado en responder.")),
          3_000,
        ),
      ),
    ]);
    return {
      ok: true,
      error: "",
      login: health.account.login,
      server: health.account.server,
      balance: health.account.balance,
      currency: health.account.currency,
      demo: health.account.trade_mode === 0,
      tradeAllowed: health.terminal.trade_allowed,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo contactar con el puente de MT5.",
      login: null,
      server: "",
      balance: null,
      currency: "",
      demo: false,
      tradeAllowed: false,
    };
  }
}

async function loadSymbols(): Promise<BridgeSymbol[]> {
  try {
    const { symbols } = await Promise.race([
      bridgeSymbols("", 1000),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("El puente tardó demasiado en responder.")),
          5_000,
        ),
      ),
    ]);
    return symbols;
  } catch {
    return [];
  }
}

/**
 * Empareja cada mercado de la lista con el símbolo exacto del bróker. Si hay
 * varias variantes (con sufijo) se prefiere la que permite operar.
 */
function buildMarkets(symbols: BridgeSymbol[]): BotMarketOption[] {
  return MARKET_UNIVERSE.map((choice) => {
    const wanted = choice.data.toUpperCase();
    const candidates = symbols.filter(
      (symbol) => dataSymbolFor(symbol.name) === wanted,
    );
    const tradable = candidates.find((symbol) => symbol.trade_mode !== 0);
    const chosen = tradable ?? candidates[0];

    if (!chosen) {
      return {
        ...choice,
        broker: "",
        available: false,
        reason: "tu bróker no ofrece este mercado",
      };
    }

    if (!tradable) {
      return {
        ...choice,
        broker: chosen.name,
        available: false,
        reason: "el bróker no permite operar con este símbolo",
      };
    }

    return {
      ...choice,
      broker: tradable.name,
      available: true,
      reason: "",
    };
  });
}

function BotSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-40 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-40 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      </div>
      <div className="h-56 animate-pulse rounded-xl border border-line bg-surface-2/60" />
    </div>
  );
}
