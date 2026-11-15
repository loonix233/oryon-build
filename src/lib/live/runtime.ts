import {
  evaluateGroup,
  type EvaluationContext,
} from "@/lib/backtest/evaluate";
import { buildHigherTimeframeMap } from "@/lib/backtest/higher-timeframe";
import { computeIndicatorMap } from "@/lib/backtest/indicators";
import { isTradingTime } from "@/lib/backtest/time";
import { loadCandles } from "@/lib/market/data";
import { TIMEFRAME_MINUTES } from "@/lib/market/types";
import type { Candle, Market } from "@/lib/market/types";
import {
  bridgeClose,
  bridgeDeals,
  bridgeHealth,
  bridgeModify,
  bridgeOrder,
  bridgePositions,
  bridgeSymbol,
  type BridgeAccount,
  type BridgePosition,
  type BridgeSymbol,
  type BridgeTick,
} from "@/lib/live/bridge";
import { marketClosedLabel, marketClosedNow } from "@/lib/live/session";
import {
  recordDeploymentExecution,
  spreadFromTick,
} from "@/lib/execution/quality";
import {
  notifyDeploymentEvent,
  notifyPilotDailyLoss,
} from "@/lib/notifications/events";
import {
  dataSymbolFor,
  marketForBrokerSymbol,
} from "@/lib/live/symbols";
import { prisma } from "@/lib/db";
import type { Strategy } from "@/lib/strategy/schema";
import {
  atrAt,
  bestPriceSince,
  buildExitPlan,
  manageStop,
  manageTarget,
} from "@/lib/strategy/exits";

const TICK_MS = 30_000;
/** Margen para considerar que los datos de mercado siguen vivos. */
const MAX_CANDLE_AGE_FACTOR = 1.5;

interface LiveState {
  timers: Map<string, ReturnType<typeof setInterval>>;
  locks: Set<string>;
  /** Momento en que empezó el ciclo en curso, para detectar cuelgues. */
  lockSince: Map<string, number>;
  /** Última vez que se avisó de que el mercado estaba cerrado, por despliegue. */
  closedNote: Map<string, number>;
  booted: boolean;
}

const globalForLive = globalThis as unknown as {
  __oryonLive?: LiveState;
};

const state: LiveState =
  globalForLive.__oryonLive ??
  (globalForLive.__oryonLive = {
    timers: new Map(),
    locks: new Set(),
    lockSince: new Map(),
    closedNote: new Map(),
    booted: false,
  });
// Una versión anterior del runtime no tenía `lockSince`: lo completamos.
if (!state.lockSince) state.lockSince = new Map();
if (!state.closedNote) state.closedNote = new Map();

interface ActivePosition {
  ticket: string;
  side: "long" | "short";
  volume: number;
  entryPrice: number;
  sl: number | null;
  tp: number | null;
  openedBarTime: Date | null;
  source: "live" | "dry";
  profit: number;
}

function timeframeMs(timeframe: Strategy["timeframe"]): number {
  return TIMEFRAME_MINUTES[timeframe] * 60_000;
}

function isTimeframe(value: string): value is Strategy["timeframe"] {
  return value in TIMEFRAME_MINUTES;
}

function lastClosedIndex(candles: Candle[], timeframe: Strategy["timeframe"]): number {
  if (candles.length === 0) return -1;
  const last = candles[candles.length - 1];
  const forming = last.time + timeframeMs(timeframe) > Date.now() + 5_000;
  return forming ? candles.length - 2 : candles.length - 1;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Especificación de símbolo para la simulación en la nube. No hay bróker
 * detrás, así que se usan valores conservadores por tipo de mercado.
 */
function cloudSymbol(brokerSymbol: string, market: Market): BridgeSymbol {
  const upper = brokerSymbol.toUpperCase();
  const metal = upper.startsWith("XAU") || upper.startsWith("XAG");
  const crypto = market === "crypto";
  return {
    name: brokerSymbol,
    description: brokerSymbol,
    path: "",
    trade_mode: 0,
    volume_min: crypto ? 0.0001 : 0.01,
    volume_step: crypto ? 0.0001 : 0.01,
    volume_max: crypto ? 1_000 : 100,
    contract_size: crypto ? 1 : metal ? 10 : 10_000,
    digits: crypto ? 6 : metal ? 2 : 5,
    spread: 0,
  };
}

/** Precio de simulación: cierre de la última vela con el spread de la estrategia. */
function cloudTick(last: Candle, strategy: Strategy): BridgeTick {
  const spreadPct = Math.max(0, strategy.costs.spreadPct) / 100;
  const mid = last.close;
  return {
    bid: mid * (1 - spreadPct / 2),
    ask: mid * (1 + spreadPct / 2),
    last: mid,
    time: last.time,
  };
}

/** Cuenta virtual de la simulación en la nube. */
function cloudAccount(): BridgeAccount {
  const balance = 100_000;
  return {
    login: 0,
    server: "Oryon Cloud",
    name: "Simulación en la nube",
    currency: "USD",
    balance,
    equity: balance,
    margin: 0,
    margin_free: balance,
    leverage: 100,
    trade_mode: 0,
    trade_allowed: true,
    trade_expert: true,
  };
}

function lotsFor(
  equity: number,
  riskPct: number,
  price: number,
  symbol: BridgeSymbol,
): number {
  if (!Number.isFinite(equity) || equity <= 0) return 0;
  if (!Number.isFinite(riskPct) || riskPct <= 0) return 0;
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (!Number.isFinite(symbol.contract_size) || symbol.contract_size <= 0)
    return 0;
  const notional = (equity * riskPct) / 100;
  const raw = notional / (price * symbol.contract_size);
  const step =
    Number.isFinite(symbol.volume_step) && symbol.volume_step > 0
      ? symbol.volume_step
      : 0.01;
  const minimum =
    Number.isFinite(symbol.volume_min) && symbol.volume_min > 0
      ? symbol.volume_min
      : step;
  const maximum =
    Number.isFinite(symbol.volume_max) && symbol.volume_max > 0
      ? symbol.volume_max
      : raw;
  const lots = Math.floor(raw / step + 1e-9) * step;
  if (!Number.isFinite(lots) || lots < minimum) return 0;
  return round(Math.min(lots, maximum), 8);
}

function stopIsTighter(
  current: number | null,
  candidate: number,
  side: "long" | "short",
): boolean {
  if (current === null || current <= 0) return true;
  return side === "long" ? candidate > current : candidate < current;
}

function dryPnl(
  side: "long" | "short",
  entry: number,
  exit: number,
  volume: number,
  symbol: BridgeSymbol,
): number {
  const direction = side === "long" ? 1 : -1;
  return (exit - entry) * direction * volume * symbol.contract_size;
}

function positionFromBridge(position: BridgePosition): ActivePosition {
  return {
    ticket: String(position.ticket),
    side: position.type === 0 ? "long" : "short",
    volume: position.volume,
    entryPrice: position.price_open,
    sl: position.sl || null,
    tp: position.tp || null,
    openedBarTime: position.time ? new Date(position.time * 1000) : null,
    source: "live",
    profit: position.profit,
  };
}

async function logEvent(
  deploymentId: string,
  level: "info" | "warn" | "error" | "trade",
  message: string,
  data?: unknown,
): Promise<void> {
  await prisma.deploymentEvent.create({
    data: {
      deploymentId,
      level,
      message,
      data: data === undefined ? undefined : (data as object),
    },
  });
}

async function setLastError(
  deploymentId: string,
  message: string,
  notifyEvent?: "order_rejected",
): Promise<void> {
  const current = await prisma.deployment.findUnique({
    where: { id: deploymentId },
    select: { lastError: true },
  });
  if (!current) return; // El despliegue se borró mientras corría el ciclo.
  await prisma.deployment.update({
    where: { id: deploymentId },
    data: { lastError: message },
  });
  if (current.lastError !== message) {
    await logEvent(deploymentId, "error", message);
    if (notifyEvent) {
      void notifyDeploymentEvent(deploymentId, notifyEvent, message);
    }
  }
}

/** Prisma lanza P2025 cuando el registro desaparece (borrado en caliente). */
function isMissingRecord(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "P2025"
  );
}

async function snapshot(
  deploymentId: string,
  balance: number,
  openPnl: number,
): Promise<void> {
  await prisma.liveSnapshot.create({
    data: {
      deploymentId,
      equity: balance + openPnl,
      balance,
      openPnl,
    },
  });

  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60_000);
  await prisma.liveSnapshot.deleteMany({
    where: { deploymentId, createdAt: { lt: cutoff } },
  });
}

async function openOrderFor(deploymentId: string) {
  return prisma.liveOrder.findFirst({
    where: { deploymentId, status: "open" },
    orderBy: { openedAt: "desc" },
  });
}

async function reconcileLive(
  deploymentId: string,
  magic: number,
  positions: BridgePosition[],
  account: BridgeAccount,
): Promise<ActivePosition | null> {
  const openOrder = await openOrderFor(deploymentId);

  if (positions.length === 0) {
    if (openOrder) {
      let pnl: number | null = null;
      let exitPrice: number | null = null;
      let closedAt = new Date();

      try {
        const since = Math.floor(openOrder.openedAt.getTime() / 1000) - 60;
        const { deals } = await bridgeDeals({
          magic,
          since,
          limit: 100,
        });
        const related = deals.filter(
          (deal) =>
            String(deal.position_id) === openOrder.ticket &&
            (deal.entry === 1 || deal.entry === 2 || deal.entry === 3),
        );
        if (related.length > 0) {
          pnl = related.reduce(
            (sum, deal) => sum + deal.profit + deal.commission + deal.swap,
            0,
          );
          const out = related.find((deal) => deal.entry === 1 || deal.entry === 2);
          if (out) {
            exitPrice = out.price;
            closedAt = new Date(out.time * 1000);
          }
        }
      } catch {
        // El histórico no es imprescindible para cerrar el registro local.
      }

      await prisma.liveOrder.update({
        where: { id: openOrder.id },
        data: {
          status: "closed",
          exitPrice,
          pnl,
          closedAt,
          reason: "broker",
        },
      });
      await logEvent(
        deploymentId,
        "trade",
        pnl === null
          ? "Posición cerrada por el bróker (sin histórico disponible)."
          : `Posición cerrada por el bróker: ${pnl.toFixed(2)} ${account.currency}.`,
        { pnl, ticket: openOrder.ticket },
      );
    }
    return null;
  }

  const position = positionFromBridge(positions[0]);

  if (!openOrder) {
    await prisma.liveOrder.create({
      data: {
        deploymentId,
        ticket: position.ticket,
        side: position.side,
        volume: position.volume,
        entryPrice: position.entryPrice,
        sl: position.sl,
        tp: position.tp,
        status: "open",
        reason: "reconciliado",
        openedBarTime: position.openedBarTime,
      },
    });
  } else if (openOrder.ticket !== position.ticket) {
    await prisma.liveOrder.update({
      where: { id: openOrder.id },
      data: { ticket: position.ticket },
    });
  }

  return position;
}

async function activeDryPosition(
  deploymentId: string,
): Promise<ActivePosition | null> {
  const order = await openOrderFor(deploymentId);
  if (!order) return null;
  return {
    ticket: order.ticket,
    side: order.side === "short" ? "short" : "long",
    volume: order.volume,
    entryPrice: order.entryPrice,
    sl: order.sl,
    tp: order.tp,
    openedBarTime: order.openedBarTime,
    source: "dry",
    profit: 0,
  };
}

async function closeDry(
  orderId: string,
  exitPrice: number,
  symbol: BridgeSymbol,
  reason: string,
  closedBarTime: Date | null,
): Promise<void> {
  const order = await prisma.liveOrder.findUnique({ where: { id: orderId } });
  if (!order || order.status !== "open") return;
  const pnl = dryPnl(
    order.side === "short" ? "short" : "long",
    order.entryPrice,
    exitPrice,
    order.volume,
    symbol,
  );
  await prisma.liveOrder.update({
    where: { id: order.id },
    data: {
      status: "closed",
      exitPrice,
      pnl,
      closedAt: new Date(),
      closedBarTime,
      reason,
    },
  });
}

async function closePosition(
  deploymentId: string,
  position: ActivePosition,
  symbol: BridgeSymbol,
  tick: BridgeTick,
  reason: string,
  closedBarTime: Date | null,
): Promise<boolean> {
  const order = await openOrderFor(deploymentId);
  if (!order) return true;

  const requestedAt = new Date();
  const started = Date.now();
  const spread = spreadFromTick(tick);
  const requestedPrice = position.side === "long" ? tick.bid : tick.ask;
  const record = (
    ok: boolean,
    filledPrice: number,
    retcode: number,
    detail: string,
  ) => {
    void recordDeploymentExecution(deploymentId, {
      mode: position.source === "dry" ? "dry" : "live",
      action: "close",
      side: position.side,
      ticket: position.ticket,
      requestedPrice,
      filledPrice,
      volume: position.volume,
      spread: spread.spread,
      spreadPct: spread.spreadPct,
      latencyMs: Date.now() - started,
      retcode,
      ok,
      reason: detail,
      requestedAt,
    });
  };

  if (position.source === "dry") {
    const exitPrice = position.side === "long" ? tick.bid : tick.ask;
    await closeDry(order.id, exitPrice, symbol, reason, closedBarTime);
    record(true, exitPrice, 0, "simulada");
    await logEvent(
      deploymentId,
      "trade",
      `Cierre simulado (${reason}) a ${exitPrice}.`,
      { orderId: order.id, exitPrice, reason },
    );
    return true;
  }

  try {
    const result = await bridgeClose({ ticket: position.ticket });
    const closed = result.closed[0];
    if (!closed?.ok) {
      record(
        false,
        0,
        closed?.retcode ?? 0,
        closed?.comment ?? "cierre rechazado",
      );
      await setLastError(
        deploymentId,
        `El bróker rechazó el cierre: ${closed?.comment ?? "sin detalle"}.`,
        "order_rejected",
      );
      return false;
    }
    record(true, closed.price, closed.retcode, closed.comment);
    await prisma.liveOrder.update({
      where: { id: order.id },
      data: {
        status: "closed",
        exitPrice: closed.price,
        pnl: closed.profit,
        closedAt: new Date(),
        closedBarTime,
        reason,
      },
    });
    await logEvent(
      deploymentId,
      "trade",
      `Cierre ejecutado (${reason}) a ${closed.price}.`,
      { orderId: order.id, profit: closed.profit, reason },
    );
    return true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al cerrar la posición.";
    record(false, 0, 0, message);
    await setLastError(deploymentId, message, "order_rejected");
    return false;
  }
}

async function openPosition(
  deploymentId: string,
  magic: number,
  strategy: Strategy,
  riskPct: number,
  account: BridgeAccount,
  symbol: BridgeSymbol,
  tick: BridgeTick,
  side: "long" | "short",
  signalBar: Candle,
  candles: Candle[],
  signalIndex: number,
  dryRun: boolean,
): Promise<boolean> {
  const price = side === "long" ? tick.ask : tick.bid;
  const volume = lotsFor(account.equity, riskPct, price, symbol);

  if (volume <= 0) {
    await setLastError(
      deploymentId,
      `El tamaño calculado queda por debajo del lote mínimo (${symbol.volume_min}); riesgo ${riskPct}% sobre ${account.equity} de equity.`,
    );
    return false;
  }

  const plan = buildExitPlan({
    risk: strategy.risk,
    side,
    entry: price,
    candles,
    index: signalIndex,
    digits: symbol.digits,
  });
  const sl = plan.stopPrice;
  const tp = plan.targetPrice;

  if (plan.notes.length > 0) {
    await logEvent(deploymentId, "warn", plan.notes.join(" "), {
      sl,
      tp,
      mode: strategy.risk.stopLossMode,
    });
  }

  const requestedAt = new Date();
  const started = Date.now();
  const spread = spreadFromTick(tick);
  const record = (
    ok: boolean,
    filledPrice: number,
    retcode: number,
    reason: string,
    filledVolume: number,
    ticket: string,
  ) => {
    void recordDeploymentExecution(deploymentId, {
      mode: dryRun ? "dry" : "live",
      action: "open",
      side,
      ticket,
      requestedPrice: price,
      filledPrice,
      volume: filledVolume,
      spread: spread.spread,
      spreadPct: spread.spreadPct,
      latencyMs: Date.now() - started,
      retcode,
      ok,
      reason,
      requestedAt,
    });
  };

  try {
    const result = await bridgeOrder({
      symbol: symbol.name,
      side: side === "long" ? "buy" : "sell",
      volume,
      sl,
      tp,
      magic,
      comment: "oryon",
      dryRun,
    });

    if (!result.ok) {
      record(
        false,
        0,
        result.retcode,
        result.comment,
        result.volume || volume,
        result.ticket,
      );
      await setLastError(
        deploymentId,
        `Orden rechazada (${result.retcode}): ${result.comment} (tamaño calculado ${volume} lote, riesgo ${riskPct}%).`,
        "order_rejected",
      );
      return false;
    }

    record(
      true,
      result.price || price,
      result.retcode,
      result.comment,
      result.volume || volume,
      result.ticket,
    );

    await prisma.liveOrder.create({
      data: {
        deploymentId,
        ticket: dryRun ? `dry-${Date.now()}` : result.ticket,
        side,
        volume: result.volume || volume,
        entryPrice: result.price || price,
        sl,
        tp,
        status: "open",
        retcode: result.retcode,
        reason: dryRun ? "simulada" : "mercado",
        openedBarTime: new Date(signalBar.time),
      },
    });

    await logEvent(
      deploymentId,
      "trade",
      dryRun
        ? `Entrada simulada ${side === "long" ? "largo" : "corto"} ${volume} a ${price}.`
        : `Entrada ${side === "long" ? "largo" : "corto"} ${volume} a ${result.price}.`,
      { side, volume, price, sl, tp, retcode: result.retcode },
    );

    return true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al enviar la orden.";
    record(false, 0, 0, message, volume, "");
    await setLastError(deploymentId, message, "order_rejected");
    return false;
  }
}

async function realizeDailyLoss(deploymentId: string): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const closed = await prisma.liveOrder.findMany({
    where: {
      deploymentId,
      status: "closed",
      closedAt: { gte: start },
      pnl: { not: null },
    },
    select: { pnl: true },
  });
  return closed.reduce((sum, order) => sum + (order.pnl ?? 0), 0);
}

/** Pérdida cerrada hoy de todos los despliegues de un mismo piloto. */
async function realizeBotLoss(
  userId: string,
  botName: string,
): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const closed = await prisma.liveOrder.findMany({
    where: {
      status: "closed",
      closedAt: { gte: start },
      pnl: { not: null },
      deployment: { userId, botName },
    },
    select: { pnl: true },
  });
  return closed.reduce((sum, order) => sum + (order.pnl ?? 0), 0);
}

/**
 * Freno de emergencia del piloto: cierra lo abierto, apaga todos sus
 * despliegues y los deja en error con el motivo visible.
 */
async function haltBot(
  userId: string,
  botName: string,
  message: string,
): Promise<void> {
  const rows = await prisma.deployment.findMany({
    where: { userId, botName, status: { in: ["running", "error"] } },
    select: { id: true, status: true, magic: true, symbol: true, mode: true },
  });
  const wasRunning = rows.some((row) => row.status === "running");

  for (const row of rows) {
    stopTimer(row.id);

    if (row.mode === "live") {
      try {
        const { positions } = await bridgePositions({
          magic: row.magic,
          symbol: row.symbol,
        });
        for (const position of positions) {
          const started = Date.now();
          const side = position.type === 0 ? "long" : "short";
          try {
            const result = await bridgeClose({
              ticket: String(position.ticket),
            });
            const closed = result.closed[0];
            void recordDeploymentExecution(row.id, {
              mode: "live",
              action: "close",
              side,
              ticket: String(position.ticket),
              requestedPrice: 0,
              filledPrice: closed?.price ?? 0,
              volume: position.volume,
              latencyMs: Date.now() - started,
              retcode: closed?.retcode ?? 0,
              ok: Boolean(closed?.ok),
              reason: closed?.comment ?? "",
            });
          } catch (error) {
            void recordDeploymentExecution(row.id, {
              mode: "live",
              action: "close",
              side,
              ticket: String(position.ticket),
              requestedPrice: 0,
              filledPrice: 0,
              volume: position.volume,
              latencyMs: Date.now() - started,
              retcode: 0,
              ok: false,
              reason:
                error instanceof Error ? error.message : "cierre de emergencia",
            });
            // Si una posición no se puede cerrar, mantiene su stop en el bróker.
          }
        }
        if (positions.length > 0) {
          await prisma.liveOrder.updateMany({
            where: { deploymentId: row.id, status: "open" },
            data: {
              status: "closed",
              closedAt: new Date(),
              pnl: positions.reduce((sum, position) => sum + position.profit, 0),
              reason: "límite del piloto",
            },
          });
        }
      } catch {
        // El puente puede estar caído; se detiene igualmente el despliegue.
      }
    }

    await prisma.deployment.update({
      where: { id: row.id },
      data: { status: "error", stoppedAt: new Date(), lastError: message },
    });
    await logEvent(row.id, "error", message);
  }

  if (rows.length > 0 && wasRunning) {
    notifyPilotDailyLoss({
      userId,
      botName,
      symbols: [...new Set(rows.map((row) => row.symbol))],
      message,
    });
  }
}

async function tickDeployment(deploymentId: string): Promise<void> {
  if (state.locks.has(deploymentId)) {
    const since = state.lockSince.get(deploymentId) ?? 0;
    // Un ciclo no debería durar más de dos minutos. Si se cuelga (por ejemplo,
    // el proveedor de datos no responde), lo liberamos para no bloquear el
    // despliegue para siempre.
    if (Date.now() - since < 120_000) return;
    state.locks.delete(deploymentId);
  }
  state.locks.add(deploymentId);
  state.lockSince.set(deploymentId, Date.now());

  try {
    const deployment = await prisma.deployment.findUnique({
      where: { id: deploymentId },
      include: { version: true },
    });
    if (!deployment || deployment.status !== "running") return;

    const definition = deployment.version.definition as unknown as Strategy;
    /**
     * El despliegue manda sobre el símbolo: así una misma estrategia puede
     * vigilar varios mercados a la vez. Las reglas, indicadores y costes se
     * mantienen; solo cambian el símbolo y el proveedor de datos.
     */
    const strategy: Strategy = {
      ...definition,
      symbol: dataSymbolFor(deployment.symbol),
      market: marketForBrokerSymbol(deployment.symbol),
      timeframe: isTimeframe(deployment.timeframe)
        ? deployment.timeframe
        : definition.timeframe,
    };

    let account: BridgeAccount;
    let symbol: BridgeSymbol;
    let tick: BridgeTick;

    if (deployment.mode === "live") {
      const health = await bridgeHealth();
      if (!health.terminal.connected) {
        throw new Error("MT5 no está conectado.");
      }
      if (!health.terminal.trade_allowed) {
        throw new Error(
          "El trading algorítmico está desactivado en MT5. Pulsa el botón «Trading algorítmico» de la barra de herramientas.",
        );
      }

      account = health.account;
      if (account.trade_mode !== 0 && !deployment.allowReal) {
        await stopWithError(
          deploymentId,
          "La cuenta conectada no es demo. Activa «permitir cuenta real» en el despliegue para operar en ella.",
        );
        return;
      }

      const resolved = await bridgeSymbol(deployment.symbol);
      symbol = resolved.symbol;
      const resolvedTick = resolved.tick;
      if (!resolvedTick || resolvedTick.bid <= 0 || resolvedTick.ask <= 0) {
        if (marketClosedNow(strategy.market)) {
          await prisma.deployment
            .update({
              where: { id: deploymentId },
              data: { lastTickAt: new Date() },
            })
            .catch(() => undefined);
          await noteMarketClosed(deploymentId, deployment.symbol);
          return;
        }
        throw new Error(
          `Sin precios para ${deployment.symbol}. El mercado puede estar cerrado.`,
        );
      }
      tick = resolvedTick;
    } else {
      // Simulación en la nube: no hay puente. Se usa el cierre de la última
      // vela y el spread de la estrategia para construir el precio.
      const preview = await loadCandles(
        {
          symbol: strategy.symbol,
          market: strategy.market,
          timeframe: strategy.timeframe,
          bars: 400,
        },
        "real",
        { bypassCache: timeframeMs(strategy.timeframe) <= 5 * 60_000 },
      );
      const last = preview.candles.at(-1);
      if (preview.source !== "real" || !last) {
        throw new Error("No hay datos reales para simular este despliegue.");
      }
      symbol = cloudSymbol(deployment.symbol, strategy.market);
      tick = cloudTick(last, strategy);
      account = cloudAccount();
    }

    const loaded = await loadCandles(
      {
        symbol: strategy.symbol,
        market: strategy.market,
        timeframe: strategy.timeframe,
        bars: 400,
      },
      "real",
      { bypassCache: timeframeMs(strategy.timeframe) <= 5 * 60_000 },
    );

    if (loaded.source !== "real") {
      throw new Error(
        "No hay datos reales para esta estrategia; no se opera con datos sintéticos.",
      );
    }

    const candles = loaded.candles;
    const lastCandle = candles.at(-1);
    const maxCandleAge = Math.max(
      timeframeMs(strategy.timeframe) * MAX_CANDLE_AGE_FACTOR,
      90 * 60_000,
    );
    if (!lastCandle || Date.now() - lastCandle.time > maxCandleAge) {
      // En fin de semana las velas se quedan congeladas: es lo normal, no un
      // fallo. Se espera en silencio y se avisa como mucho una vez por hora.
      if (marketClosedNow(strategy.market)) {
        await prisma.deployment
          .update({ where: { id: deploymentId }, data: { lastTickAt: new Date() } })
          .catch(() => undefined);
        await noteMarketClosed(deploymentId, deployment.symbol);
        return;
      }
      throw new Error(
        `Los datos de ${strategy.symbol} están desactualizados: el mercado parece cerrado o el proveedor no responde.`,
      );
    }

    const signalIndex = lastClosedIndex(candles, strategy.timeframe);
    if (signalIndex < 2) {
      throw new Error("No hay suficientes velas cerradas para evaluar la estrategia.");
    }

    const indicators = computeIndicatorMap(candles, strategy.indicators);
    const evaluationContext: EvaluationContext = {
      baseTimeframe: strategy.timeframe,
      higherTimeframes: buildHigherTimeframeMap(strategy, candles),
    };
    const signalBar = candles[signalIndex];
    const isNewBar =
      !deployment.lastBarTime ||
      signalBar.time > deployment.lastBarTime.getTime();

    const positions =
      deployment.mode === "live"
        ? (await bridgePositions({ magic: deployment.magic, symbol: deployment.symbol }))
            .positions
        : [];

    const livePosition =
      deployment.mode === "live"
        ? await reconcileLive(
            deploymentId,
            deployment.magic,
            positions,
            account,
          )
        : null;

    const dryPosition =
      deployment.mode === "dry"
        ? await activeDryPosition(deploymentId)
        : null;

    const position = livePosition ?? dryPosition;
    const openPnl =
      livePosition?.profit ??
      (dryPosition
        ? dryPnl(
            dryPosition.side,
            dryPosition.entryPrice,
            dryPosition.side === "long" ? tick.bid : tick.ask,
            dryPosition.volume,
            symbol,
          )
        : 0);

    const realized = await realizeDailyLoss(deploymentId);
    const dryRealized =
      deployment.mode === "dry"
        ? (
            await prisma.liveOrder.aggregate({
              where: { deploymentId, status: "closed" },
              _sum: { pnl: true },
            })
          )._sum.pnl ?? 0
        : 0;

    try {
      await prisma.deployment.update({
        where: { id: deploymentId },
        data: {
          lastTickAt: new Date(),
          lastError: "",
          ...(isNewBar ? { lastBarTime: new Date(signalBar.time) } : {}),
        },
      });
    } catch (error) {
      // Borrado mientras el ciclo estaba en marcha: no hay nada que guardar.
      if (isMissingRecord(error)) return;
      throw error;
    }

    const baseBalance =
      deployment.mode === "dry" ? account.balance + dryRealized : account.balance;
    await snapshot(deploymentId, baseBalance, openPnl);

    if (deployment.botName) {
      const botLoss = await realizeBotLoss(deployment.userId, deployment.botName);
      const botBaseline = account.balance - botLoss;
      const botLimit =
        deployment.maxDailyLossPct > 0
          ? -(botBaseline * deployment.maxDailyLossPct) / 100
          : null;
      if (botLimit !== null && botLoss <= botLimit) {
        await haltBot(
          deployment.userId,
          deployment.botName,
          `Límite de pérdida diaria del piloto alcanzado (${botLoss.toFixed(2)} ${account.currency}).`,
        );
        return;
      }
    }

    const dailyLimit =
      deployment.maxDailyLossPct > 0
        ? -(baseBalance * deployment.maxDailyLossPct) / 100
        : null;
    if (dailyLimit !== null && realized <= dailyLimit) {
      if (position) {
        await closePosition(
          deploymentId,
          position,
          symbol,
          tick,
          "límite diario",
          new Date(signalBar.time),
        );
      }
      await stopWithError(
        deploymentId,
        `Límite de pérdida diaria alcanzado (${realized.toFixed(2)} ${account.currency}).`,
        "daily_loss",
      );
      return;
    }

    if (!isNewBar) return;

    // Breakeven y trailing: se calculan con velas ya cerradas. El stop nuevo
    // se aplica antes de comprobar las salidas de esta vela.
    if (
      position &&
      (strategy.risk.trailingMode !== "none" ||
        strategy.risk.breakevenEnabled ||
        (strategy.risk.trailingTakeProfitMode ?? "none") !== "none")
    ) {
      const best =
        bestPriceSince(
          candles,
          position.openedBarTime,
          position.side,
          signalIndex - 1,
        ) ?? position.entryPrice;
      const atr =
        strategy.risk.trailingMode === "atr"
          ? atrAt(candles, signalIndex - 1, strategy.risk.trailingAtrPeriod)
          : null;
      const tpAtr =
        strategy.risk.trailingTakeProfitMode === "atr"
          ? atrAt(
              candles,
              signalIndex - 1,
              strategy.risk.trailingTakeProfitAtrPeriod,
            )
          : null;

      const nextStop = manageStop({
        risk: strategy.risk,
        side: position.side,
        entry: position.entryPrice,
        bestPrice: best,
        stopPrice: position.sl,
        atr,
        digits: symbol.digits,
      });

      const nextTarget = manageTarget({
        risk: strategy.risk,
        side: position.side,
        entry: position.entryPrice,
        bestPrice: best,
        targetPrice: position.tp,
        atr: tpAtr,
        digits: symbol.digits,
      });

      const stopChanged =
        nextStop !== null && stopIsTighter(position.sl, nextStop, position.side);
      const targetChanged =
        nextTarget !== null && nextTarget !== position.tp;

      if (stopChanged || targetChanged) {
        const newSl = stopChanged ? nextStop : position.sl;
        const newTp = targetChanged ? nextTarget : position.tp;
        if (position.source === "live") {
          try {
            const modified = await bridgeModify({
              ticket: Number(position.ticket),
              sl: newSl ?? null,
              tp: newTp ?? null,
            });
            if (modified.ok) {
              if (stopChanged) {
                position.sl = newSl;
                await prisma.liveOrder.updateMany({
                  where: {
                    deploymentId,
                    status: "open",
                    ticket: position.ticket,
                  },
                  data: { sl: newSl },
                });
              }
              if (targetChanged) {
                position.tp = newTp;
                await prisma.liveOrder.updateMany({
                  where: {
                    deploymentId,
                    status: "open",
                    ticket: position.ticket,
                  },
                  data: { tp: newTp },
                });
              }
              await logEvent(
                deploymentId,
                "info",
                `Stop/objetivo actualizados: SL ${newSl}, TP ${newTp}.`,
                { sl: newSl, tp: newTp },
              );
            }
          } catch {
            // Si el bróker rechaza el cambio, los valores anteriores siguen.
          }
        } else {
          if (stopChanged) {
            position.sl = newSl;
            await prisma.liveOrder.updateMany({
              where: { deploymentId, status: "open" },
              data: { sl: newSl },
            });
          }
          if (targetChanged) {
            position.tp = newTp;
            await prisma.liveOrder.updateMany({
              where: { deploymentId, status: "open" },
              data: { tp: newTp },
            });
          }
          await logEvent(
            deploymentId,
            "info",
            `Stop/objetivo simulados actualizados: SL ${newSl}, TP ${newTp}.`,
            { sl: newSl, tp: newTp },
          );
        }
      }
    }

    const canTradeTime = isTradingTime(strategy.timeFilter, signalBar.time);
    const longEntry = strategy.entry.long
      ? evaluateGroup(
          strategy.entry.long,
          candles,
          indicators,
          signalIndex,
          evaluationContext,
        )
      : false;
    const shortEntry = strategy.entry.short
      ? evaluateGroup(
          strategy.entry.short,
          candles,
          indicators,
          signalIndex,
          evaluationContext,
        )
      : false;
    const exitLong = strategy.exit.long
      ? evaluateGroup(
          strategy.exit.long,
          candles,
          indicators,
          signalIndex,
          evaluationContext,
        )
      : false;
    const exitShort = strategy.exit.short
      ? evaluateGroup(
          strategy.exit.short,
          candles,
          indicators,
          signalIndex,
          evaluationContext,
        )
      : false;

    const canLong = strategy.direction !== "short";
    const canShort = strategy.direction !== "long";
    const entryLong = canLong && canTradeTime && longEntry;
    const entryShort = canShort && canTradeTime && shortEntry;

    if (position) {
      const isLong = position.side === "long";
      const signalExit = isLong ? exitLong : exitShort;
      const opposite = isLong ? entryShort : entryLong;
      const reverse = strategy.reverseOnOpposite && opposite;

      const maxBars = strategy.risk.maxBarsInTrade;
      let heldBars = 0;
      if (maxBars !== null && position.openedBarTime) {
        const entryIndex = candles.findIndex(
          (candle) => candle.time >= position.openedBarTime!.getTime(),
        );
        if (entryIndex >= 0) heldBars = signalIndex - entryIndex;
      }
      const timeExit = maxBars !== null && heldBars >= maxBars;

      let stopExit: number | null = null;
      if (position.source === "dry" && position.sl !== null && position.tp !== null) {
        const hitStop = isLong
          ? signalBar.low <= position.sl
          : signalBar.high >= position.sl;
        const hitTarget = isLong
          ? signalBar.high >= position.tp
          : signalBar.low <= position.tp;
        if (hitStop) stopExit = position.sl;
        else if (hitTarget) stopExit = position.tp;
      } else if (position.source === "dry" && position.sl !== null) {
        const hitStop = isLong
          ? signalBar.low <= position.sl
          : signalBar.high >= position.sl;
        if (hitStop) stopExit = position.sl;
      } else if (position.source === "dry" && position.tp !== null) {
        const hitTarget = isLong
          ? signalBar.high >= position.tp
          : signalBar.low <= position.tp;
        if (hitTarget) stopExit = position.tp;
      }

      if (stopExit !== null) {
        if (position.source === "dry") {
          const order = await openOrderFor(deploymentId);
          if (order) {
            await closeDry(
              order.id,
              stopExit,
              symbol,
              stopExit === position.sl ? "stop" : "objetivo",
              new Date(signalBar.time),
            );
            await logEvent(
              deploymentId,
              "trade",
              `Salida simulada por ${stopExit === position.sl ? "stop" : "objetivo"} a ${stopExit}.`,
            );
          }
        }
      } else if (signalExit || timeExit || reverse) {
        const reason = reverse ? "reversión" : timeExit ? "tiempo" : "señal";
        const closed = await closePosition(
          deploymentId,
          position,
          symbol,
          tick,
          reason,
          new Date(signalBar.time),
        );

        if (closed && reverse) {
          const oppositeSide: "long" | "short" = isLong ? "short" : "long";
          await openPosition(
            deploymentId,
            deployment.magic,
            strategy,
            deployment.riskPct,
            account,
            symbol,
            tick,
            oppositeSide,
            signalBar,
            candles,
            signalIndex,
            deployment.mode === "dry",
          );
        }
      }
      return;
    }

    if (!entryLong && !entryShort) return;

    const side: "long" | "short" = entryLong ? "long" : "short";
    await openPosition(
      deploymentId,
      deployment.magic,
      strategy,
      deployment.riskPct,
      account,
      symbol,
      tick,
      side,
      signalBar,
      candles,
      signalIndex,
      deployment.mode === "dry",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error desconocido en el ciclo.";
    try {
      await setLastError(deploymentId, message);
    } catch {
      // Si la base falla, no hay mucho más que hacer en este ciclo.
    }
  } finally {
    state.locks.delete(deploymentId);
    state.lockSince.delete(deploymentId);
  }
}

/**
 * El mercado está cerrado: no es un error. Se limpia el último error para que
 * la web no lo muestre en rojo y se deja un aviso como mucho una vez por hora.
 */
async function noteMarketClosed(
  deploymentId: string,
  symbol: string,
): Promise<void> {
  const last = state.closedNote.get(deploymentId) ?? 0;
  if (Date.now() - last < 60 * 60 * 1000) return;
  state.closedNote.set(deploymentId, Date.now());

  await prisma.deployment
    .update({ where: { id: deploymentId }, data: { lastError: "" } })
    .catch(() => undefined);
  await logEvent(
    deploymentId,
    "info",
    `${symbol}: ${marketClosedLabel()}. El bot esperará sin operar.`,
  );
}

async function stopWithError(
  deploymentId: string,
  message: string,
  event: "bot_failed" | "daily_loss" = "bot_failed",
): Promise<void> {
  stopTimer(deploymentId);
  await prisma.deployment.update({
    where: { id: deploymentId },
    data: { status: "error", stoppedAt: new Date(), lastError: message },
  });
  await logEvent(deploymentId, "error", message);
  void notifyDeploymentEvent(deploymentId, event, message);
}

export function stopTimer(deploymentId: string): void {
  const timer = state.timers.get(deploymentId);
  if (timer) {
    clearInterval(timer);
    state.timers.delete(deploymentId);
  }
}

/** Espera a que el ciclo en curso termine (máx. ~3 s) antes de borrar o parar. */
export async function waitForIdle(
  deploymentId: string,
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (state.locks.has(deploymentId) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export function ensureTimer(deploymentId: string): void {
  if (state.timers.has(deploymentId)) return;

  // El piloto puede tener muchos mercados. Si todos los ciclos empezaran a la
  // vez, el único puente de MT5 recibiría una ráfaga de peticiones. Repartimos
  // el primer ciclo dentro del intervalo para que vayan escalonados.
  let hash = 0;
  for (let i = 0; i < deploymentId.length; i += 1) {
    hash = (hash * 31 + deploymentId.charCodeAt(i)) % 997;
  }
  const offset = Math.floor((hash / 997) * TICK_MS);

  const timer = setInterval(() => {
    void tickDeployment(deploymentId);
  }, TICK_MS);
  const starter = setTimeout(() => {
    void tickDeployment(deploymentId);
  }, offset);
  starter.unref?.();
  timer.unref?.();
  state.timers.set(deploymentId, timer);
}

export async function ensureRuntime(): Promise<void> {
  if (state.booted) return;
  state.booted = true;
  try {
    // La base de escritorio se actualiza en caliente al añadir columnas nuevas.
    const { ensureRunnerColumns } = await import("@/lib/runner/schema");
    await ensureRunnerColumns();
  } catch {
    // Base todavía sin crear (build): las páginas lo reintentarán.
  }
  const running = await prisma.deployment.findMany({
    where: {
      status: "running",
      ...(process.env.VERCEL ? { mode: "dry" } : {}),
    },
    select: { id: true },
  });
  for (const deployment of running) {
    ensureTimer(deployment.id);
  }
}

/**
 * Vigila que todos los despliegues en marcha tengan su temporizador.
 *
 * Next puede descartar temporizadores creados dentro de una petición cuando
 * esta termina. Este planificador se arranca desde `instrumentation.ts`, fuera
 * del contexto de una petición, y recrea los que falten. Así el piloto sigue
 * operando aunque nadie tenga la web abierta.
 */
export function startScheduler(): void {
  const globalForScheduler = globalThis as unknown as {
    __oryonScheduler?: ReturnType<typeof setInterval>;
  };
  if (globalForScheduler.__oryonScheduler) return;

  const timer = setInterval(() => {
    void (async () => {
      try {
        const running = await prisma.deployment.findMany({
          where: {
            status: "running",
            ...(process.env.VERCEL ? { mode: "dry" } : {}),
          },
          select: { id: true },
        });
        for (const deployment of running) {
          ensureTimer(deployment.id);
        }
      } catch {
        // Si la base está ocupada, el siguiente ciclo lo reintenta.
      }
    })();
  }, 15_000);
  timer.unref?.();
  globalForScheduler.__oryonScheduler = timer;
}

export async function startDeployment(deploymentId: string): Promise<void> {
  const deployment = await prisma.deployment.findUnique({
    where: { id: deploymentId },
    include: { version: true },
  });
  if (!deployment) throw new Error("Despliegue no encontrado.");
  if (deployment.status === "running") {
    // Puede que el proceso se haya reiniciado y el temporizador se perdiera.
    ensureTimer(deploymentId);
    return;
  }

  if (deployment.mode === "live") {
    const health = await bridgeHealth();
    if (!health.terminal.connected) {
      throw new Error("MT5 no está conectado. Abre el terminal e inicia sesión.");
    }
    if (!health.terminal.trade_allowed) {
      throw new Error(
        "Activa el trading algorítmico en MT5: pulsa el botón «Trading algorítmico» de la barra de herramientas.",
      );
    }
    if (health.account.trade_mode !== 0 && !deployment.allowReal) {
      throw new Error(
        "La cuenta no es demo. Marca «permitir cuenta real» en el despliegue.",
      );
    }

    const { symbol } = await bridgeSymbol(deployment.symbol);
    if (symbol.trade_mode === 0) {
      throw new Error(
        `El símbolo ${deployment.symbol} no permite operar en este bróker.`,
      );
    }
  }

  await prisma.deployment.update({
    where: { id: deploymentId },
    data: {
      status: "running",
      startedAt: new Date(),
      stoppedAt: null,
      lastError: "",
    },
  });

  await logEvent(
    deploymentId,
    "info",
    `Despliegue iniciado en ${deployment.mode === "dry" ? "simulación" : "cuenta real/demo"} sobre ${deployment.symbol} (${deployment.timeframe}).`,
  );

  ensureTimer(deploymentId);
  // Escalonamos el primer ciclo: un piloto con muchos mercados no debe
  // disparar todas las descargas al proveedor de datos a la vez.
  setTimeout(
    () => void tickDeployment(deploymentId),
    500 + Math.floor(Math.random() * 8_000),
  );
}

export async function stopDeployment(
  deploymentId: string,
  options: {
    closePosition?: boolean;
    reason?: string;
    /** La parada global agrupa los avisos en uno solo. */
    notify?: boolean;
  } = {},
): Promise<void> {
  stopTimer(deploymentId);
  await waitForIdle(deploymentId);

  const deployment = await prisma.deployment.findUnique({
    where: { id: deploymentId },
  });
  if (!deployment) throw new Error("Despliegue no encontrado.");

  if (options.closePosition) {
    try {
      let symbol: BridgeSymbol;
      let tick: BridgeTick | null;

      if (deployment.mode === "live") {
        const resolved = await bridgeSymbol(deployment.symbol);
        symbol = resolved.symbol;
        tick = resolved.tick;
      } else {
        const market = marketForBrokerSymbol(deployment.symbol);
        symbol = cloudSymbol(deployment.symbol, market);
        const timeframe = isTimeframe(deployment.timeframe)
          ? deployment.timeframe
          : "1h";
        const loaded = await loadCandles(
          {
            symbol: dataSymbolFor(deployment.symbol),
            market,
            timeframe,
            bars: 10,
          },
          "real",
        ).catch(() => null);
        const last =
          loaded?.source === "real" ? loaded.candles.at(-1) : null;
        tick = last
          ? {
              bid: last.close * 0.99995,
              ask: last.close * 1.00005,
              last: last.close,
              time: last.time,
            }
          : null;
      }

      const positions =
        deployment.mode === "live"
          ? (await bridgePositions({ magic: deployment.magic, symbol: deployment.symbol }))
              .positions
          : [];
      const live = positions[0] ? positionFromBridge(positions[0]) : null;
      const dry = deployment.mode === "dry"
        ? await activeDryPosition(deploymentId)
        : null;
      const position = live ?? dry;
      if (position && tick) {
        await closePosition(
          deploymentId,
          position,
          symbol,
          tick,
          options.reason ?? "detenido",
          null,
        );
      }
    } catch (error) {
      await logEvent(
        deploymentId,
        "warn",
        `No se pudo cerrar la posición al detener: ${
          error instanceof Error ? error.message : "error desconocido"
        }`,
      );
    }
  }

  await prisma.deployment.update({
    where: { id: deploymentId },
    data: { status: "stopped", stoppedAt: new Date() },
  });

  await logEvent(
    deploymentId,
    "info",
    options.reason ? `Despliegue detenido: ${options.reason}.` : "Despliegue detenido.",
  );
  // Borrar un despliegue a propósito no es un parón que merezca un aviso.
  const reason = options.reason?.trim() ?? "";
  if (options.notify !== false && !reason.startsWith("borrado")) {
    void notifyDeploymentEvent(deploymentId, "bot_stopped", reason || "detenido");
  }
}

export async function tickNow(deploymentId: string): Promise<void> {
  await tickDeployment(deploymentId);
}

export function isLiveError(error: unknown): error is Error {
  return error instanceof Error;
}
