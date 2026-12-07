import {
  evaluateGroup,
  type EvaluationContext,
} from "@/lib/backtest/evaluate";
import { buildHigherTimeframeMap } from "@/lib/backtest/higher-timeframe";
import { computeIndicatorMap } from "@/lib/backtest/indicators";
import { isTradingTime } from "@/lib/backtest/time";
import { loadCandles } from "@/lib/market/data";
import { TIMEFRAME_MINUTES } from "@/lib/market/types";
import type { Candle } from "@/lib/market/types";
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
import { toNumber } from "@/lib/money";
import {
  lotsForSizing,
  perOrderVolume,
  type DeploymentSizing,
} from "@/lib/live/sizing";
import { moneyTargetPrice, riskTargetPrice } from "@/lib/live/targets";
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
import { consumeQuota } from "@/lib/billing/quota";
import { trustedNow } from "@/lib/time/clock";
import type { Strategy } from "@/lib/strategy/schema";
import { timeFilterSchema } from "@/lib/strategy/schema";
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

/** Lado por tendencia: cruce de las dos EMAs más rápidas de la estrategia. */
function trendSide(
  candles: Candle[],
  indicators: Record<string, Array<number | null>>,
  strategy: Strategy,
  index: number,
): "long" | "short" {
  const close = candles[index].close;
  const emas = strategy.indicators
    .filter((item) => item.kind === "ema")
    .sort((a, b) => a.period - b.period);

  // Con dos o más medias, manda el cruce rápido/lento: así el lado cambia
  // cuando la tendencia gira, en vez de quedarse siempre en el mismo.
  if (emas.length >= 2) {
    const fast = indicators[emas[0].id]?.[index];
    const slow = indicators[emas[1].id]?.[index];
    if (
      typeof fast === "number" &&
      Number.isFinite(fast) &&
      typeof slow === "number" &&
      Number.isFinite(slow)
    ) {
      return fast >= slow ? "long" : "short";
    }
  }

  const longest = emas[emas.length - 1];
  if (longest) {
    const value = indicators[longest.id]?.[index];
    if (typeof value === "number" && Number.isFinite(value)) {
      return close >= value ? "long" : "short";
    }
  }
  const start = Math.max(0, index - 199);
  let sum = 0;
  let count = 0;
  for (let i = start; i <= index; i += 1) {
    sum += candles[i].close;
    count += 1;
  }
  return close >= (count > 0 ? sum / count : close) ? "long" : "short";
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

/** Deja la última decisión legible del ciclo para la pantalla de despliegues. */
async function setDecision(
  deploymentId: string,
  message: string,
): Promise<void> {
  await prisma.deployment
    .update({ where: { id: deploymentId }, data: { lastDecision: message } })
    .catch(() => undefined);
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

async function openOrdersFor(deploymentId: string) {
  return prisma.liveOrder.findMany({
    where: { deploymentId, status: "open" },
    orderBy: { openedAt: "asc" },
  });
}

async function openOrderForTicket(deploymentId: string, ticket: string) {
  return prisma.liveOrder.findFirst({
    where: { deploymentId, status: "open", ticket },
  });
}

async function reconcileLive(
  deploymentId: string,
  magic: number,
  positions: BridgePosition[],
  account: BridgeAccount,
): Promise<ActivePosition[]> {
  const orders = await openOrdersFor(deploymentId);
  const ordersByTicket = new Map(orders.map((order) => [order.ticket, order]));
  const liveTickets = new Set(positions.map((row) => String(row.ticket)));

  // Órdenes que el bróker ya cerró (por SL/TP o a mano): se cierran también
  // en la base. Antes solo se miraba la última, así que las demás quedaban
  // abiertas para siempre.
  for (const order of orders) {
    if (liveTickets.has(order.ticket)) continue;

    let pnl: number | null = null;
    let exitPrice: number | null = null;
    let closedAt = new Date();

    try {
      const since = Math.floor(order.openedAt.getTime() / 1000) - 60;
      const { deals } = await bridgeDeals({ magic, since, limit: 200 });
      const related = deals.filter(
        (deal) =>
          String(deal.position_id) === order.ticket &&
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
      where: { id: order.id },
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
        ? `Posición ${order.ticket} cerrada por el bróker (sin histórico).`
        : `Posición ${order.ticket} cerrada por el bróker: ${pnl.toFixed(2)} ${account.currency}.`,
      { pnl, ticket: order.ticket },
    );
  }

  const active: ActivePosition[] = [];

  for (const raw of positions) {
    const position = positionFromBridge(raw);
    const existing = ordersByTicket.get(position.ticket);

    if (!existing) {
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
    } else if (
      existing.sl !== position.sl ||
      existing.tp !== position.tp ||
      toNumber(existing.volume) !== position.volume
    ) {
      await prisma.liveOrder.update({
        where: { id: existing.id },
        data: {
          sl: position.sl,
          tp: position.tp,
          volume: position.volume,
        },
      });
    }

    active.push(position);
  }

  return active;
}

async function activeDryPositions(
  deploymentId: string,
): Promise<ActivePosition[]> {
  const orders = await openOrdersFor(deploymentId);
  return orders.map((order) => ({
    ticket: order.ticket,
    side: order.side === "short" ? "short" : "long",
    volume: toNumber(order.volume),
    entryPrice: toNumber(order.entryPrice),
    sl: order.sl === null ? null : toNumber(order.sl),
    tp: order.tp === null ? null : toNumber(order.tp),
    openedBarTime: order.openedBarTime,
    source: "dry" as const,
    profit: 0,
  }));
}

/**
 * Cuenta y símbolo de reserva para la simulación. Así el modo «simulación»
 * abre y cierra posiciones aunque MetaTrader esté cerrado o desconectado: los
 * precios y las velas vienen del proveedor de datos, no del terminal.
 */
function simulatedAccount(): BridgeAccount {
  return {
    login: 0,
    server: "simulación",
    name: "Simulación",
    currency: "EUR",
    balance: 10_000,
    equity: 10_000,
    margin: 0,
    margin_free: 10_000,
    leverage: 100,
    trade_mode: 0,
    trade_allowed: true,
    trade_expert: true,
  };
}

function simulatedSymbol(name: string): BridgeSymbol {
  const crypto = marketForBrokerSymbol(name) === "crypto";
  const gold = /^XAU/i.test(name);
  return {
    name,
    description: name,
    path: "",
    trade_mode: 4,
    volume_min: 0.01,
    volume_step: 0.01,
    volume_max: 100,
    contract_size: crypto ? 1 : gold ? 100 : 100_000,
    digits: crypto ? 2 : gold ? 2 : 5,
    spread: 0,
    point: crypto ? 0.01 : gold ? 0.01 : 0.00001,
    trade_stops_level: 0,
  };
}

function tickFromPrice(price: number): BridgeTick {
  return { bid: price, ask: price, last: price, time: Date.now() };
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
    toNumber(order.entryPrice),
    exitPrice,
    toNumber(order.volume),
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
  const order = await openOrderForTicket(deploymentId, position.ticket);
  if (!order && position.source === "dry") return true;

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
    if (!order) return true;
    const exitPrice = position.side === "long" ? tick.bid : tick.ask;
    await closeDry(order.id, exitPrice, symbol, reason, closedBarTime);
    record(true, exitPrice, 0, "simulada");
    await logEvent(
      deploymentId,
      "trade",
      `Cierre simulado (${reason}) a ${exitPrice}.`,
      { orderId: order.id, exitPrice, reason },
    );
    await setDecision(deploymentId, "Posición cerrada");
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
    if (order) {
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
    }
    await logEvent(
      deploymentId,
      "trade",
      `Cierre ejecutado (${reason}) a ${closed.price}.`,
      { orderId: order?.id ?? null, ticket: position.ticket, profit: closed.profit, reason },
    );
    await setDecision(deploymentId, "Posición cerrada");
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
  sizing: DeploymentSizing,
  account: BridgeAccount,
  symbol: BridgeSymbol,
  tick: BridgeTick,
  side: "long" | "short",
  signalBar: Candle,
  candles: Candle[],
  signalIndex: number,
  closeAtR: number,
  stopLossX: number,
  dryRun: boolean,
  count = 1,
): Promise<boolean> {
  const price = side === "long" ? tick.ask : tick.bid;
  const plan = buildExitPlan({
    risk: strategy.risk,
    side,
    entry: price,
    candles,
    index: signalIndex,
    digits: symbol.digits,
  });
  let sl = plan.stopPrice;
  let tp = plan.targetPrice;
  const stopDistance = sl !== null && sl > 0 ? Math.abs(price - sl) : undefined;
  const totalVolume = lotsForSizing(
    account.equity,
    price,
    symbol,
    sizing,
    stopDistance,
  );
  const volume = perOrderVolume(totalVolume, count, sizing.mode, symbol);
  const sizingDetail =
    sizing.mode === "fixedLots"
      ? `${sizing.fixedLots} lotes`
      : sizing.mode === "fixedAmount"
        ? `importe fijo de ${sizing.fixedAmount}`
        : `${sizing.riskPct}% sobre ${account.equity} de equity`;

  if (volume <= 0) {
    await setLastError(
      deploymentId,
      `El tamaño calculado queda por debajo del lote mínimo (${symbol.volume_min}); ${sizingDetail}.`,
    );
    return false;
  }

  // Stop loss en dinero por operación: importe 100 y x0,5 = pierde 50 €;
  // x1 = pierde 100 €. 0 = se usa el stop de la estrategia.
  const moneyStopTarget =
    sizing.mode === "fixedAmount" && sizing.fixedAmount > 0 && stopLossX > 0
      ? sizing.fixedAmount * stopLossX
      : 0;
  if (moneyStopTarget > 0 && volume > 0) {
    const distance = moneyStopTarget / (volume * symbol.contract_size);
    const raw = side === "long" ? price - distance : price + distance;
    const scale = 10 ** Math.max(0, Math.min(8, symbol.digits));
    const rounded = Math.round(raw * scale) / scale;
    if (rounded > 0) sl = rounded;
  }

  // TP en dinero por operación: con importe 100 y x1,2 se cierra al ganar
  // 20 € (100 → 120); con x1,5 al ganar 50 € (100 → 150). Se usa el volumen
  // real de esta orden, no el total de la tanda.
  const moneyProfitTarget =
    sizing.mode === "fixedAmount" && sizing.fixedAmount > 0 && closeAtR > 1
      ? sizing.fixedAmount * (closeAtR - 1)
      : 0;
  if (moneyProfitTarget > 0) {
    tp = moneyTargetPrice(
      price,
      side,
      moneyProfitTarget,
      volume,
      symbol.contract_size,
      symbol.digits,
    );
  } else if (closeAtR > 0 && sl !== null && sl > 0) {
    tp = riskTargetPrice(price, sl, side, closeAtR, symbol.digits);
  }

  if (plan.notes.length > 0) {
    await logEvent(deploymentId, "warn", plan.notes.join(" "), {
      sl,
      tp,
      mode: strategy.risk.stopLossMode,
    });
  }

  // Filtro de spread: si el coste de entrar se come más del 35 % del objetivo,
  // no compensa abrir. Solo actúa con el TP de la estrategia; si el usuario
  // fija un TP en dinero (cierre por R), se respeta su elección.
  const spreadNow = spreadFromTick(tick);
  const targetDistance = tp !== null && tp > 0 ? Math.abs(tp - price) : 0;
  if (
    closeAtR === 0 &&
    targetDistance > 0 &&
    spreadNow.spread > 0 &&
    spreadNow.spread > targetDistance * 0.35
  ) {
    await logEvent(
      deploymentId,
      "warn",
      `Spread alto (${spreadNow.spread.toFixed(2)}): ${(
        (spreadNow.spread / targetDistance) *
        100
      ).toFixed(0)} % del objetivo. Se espera una mejor entrada.`,
    );
    return false;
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
    // Simulación: no pasa por el puente. La orden se abre y se guarda aquí,
    // aunque MetaTrader esté cerrado. Los precios vienen del proveedor.
    if (dryRun) {
      const ticket = `dry-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      record(true, price, 0, "simulada", volume, ticket);
      await prisma.liveOrder.create({
        data: {
          deploymentId,
          ticket,
          side,
          volume,
          entryPrice: price,
          sl,
          tp,
          status: "open",
          retcode: 0,
          reason: "simulada",
          openedBarTime: new Date(signalBar.time),
        },
      });
      await logEvent(
        deploymentId,
        "trade",
        `Entrada simulada ${side === "long" ? "largo" : "corto"} ${volume} a ${price}.`,
        { side, volume, price, sl, tp },
      );
      return true;
    }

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
        `Orden rechazada (${result.retcode}): ${result.comment} (tamaño calculado ${volume} lote, ${sizingDetail}).`,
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

    // En una tanda de varias órdenes se mantienen el mismo SL y TP absolutos
    // para que todas cierren a la vez. El ajuste al precio real de llenado se
    // reserva para órdenes sueltas.
    if (
      count === 1 &&
      !dryRun &&
      (moneyProfitTarget > 0 ||
        moneyStopTarget > 0 ||
        (closeAtR > 0 && sl !== null && sl > 0))
    ) {
      const filled = result.price || price;
      const filledVolume = result.volume || volume;
      const ticket = Number(result.ticket);
      if (filled > 0 && Number.isFinite(ticket) && ticket > 0) {
        let nextSl = sl;
        let nextTp = tp;
        if (moneyStopTarget > 0 && filledVolume > 0) {
          const distance =
            moneyStopTarget / (filledVolume * symbol.contract_size);
          const raw = side === "long" ? filled - distance : filled + distance;
          const scale = 10 ** Math.max(0, Math.min(8, symbol.digits));
          nextSl = Math.round(raw * scale) / scale;
        }
        if (moneyProfitTarget > 0) {
          nextTp = moneyTargetPrice(
            filled,
            side,
            moneyProfitTarget,
            filledVolume,
            symbol.contract_size,
            symbol.digits,
          );
        } else if (closeAtR > 0 && sl !== null && sl > 0) {
          nextTp = riskTargetPrice(filled, sl, side, closeAtR, symbol.digits);
        }

        const slChanged = nextSl !== null && nextSl !== sl;
        const tpChanged = nextTp !== null && nextTp > 0 && nextTp !== tp;
        if (slChanged || tpChanged) {
          const modified = await bridgeModify({
            ticket,
            sl: slChanged ? nextSl : sl,
            tp: tpChanged ? nextTp : tp,
          });
          if (modified.ok) {
            if (slChanged) sl = nextSl;
            if (tpChanged) tp = nextTp as number;
          } else {
            await logEvent(
              deploymentId,
              "warn",
              `No se pudieron ajustar SL/TP al precio de entrada real: ${modified.comment}`,
            );
          }
        }
      }
    }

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
      { side, volume, price: result.price || price, sl, tp, retcode: result.retcode },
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

async function openPositions(
  count: number,
  deploymentId: string,
  magic: number,
  strategy: Strategy,
  sizing: DeploymentSizing,
  account: BridgeAccount,
  symbol: BridgeSymbol,
  tick: BridgeTick,
  side: "long" | "short",
  signalBar: Candle,
  candles: Candle[],
  signalIndex: number,
  closeAtR: number,
  stopLossX: number,
  dryRun: boolean,
): Promise<number> {
  // Protección de cuenta: una tanda no puede arriesgar más del 12 % del
  // equity. El riesgo se mide con la distancia real al stop (ATR, swing,
  // porcentaje o dinero), no solo con el stop en dinero. Si la cuenta es
  // pequeña se abren menos órdenes de las configuradas; si crece, se abren
  // más hasta el máximo. Así el stop salta antes que el stop-out de margen.
  const priceForRisk = side === "long" ? tick.ask : tick.bid;
  const planForRisk = buildExitPlan({
    risk: strategy.risk,
    side,
    entry: priceForRisk,
    candles,
    index: signalIndex,
    digits: symbol.digits,
  });
  const perOrderLots =
    sizing.mode === "fixedLots" && sizing.fixedLots > 0
      ? sizing.fixedLots
      : symbol.volume_min > 0
        ? symbol.volume_min
        : 0.01;
  let stopForRisk = planForRisk.stopPrice;
  if (
    sizing.mode === "fixedAmount" &&
    sizing.fixedAmount > 0 &&
    stopLossX > 0
  ) {
    const distance =
      (sizing.fixedAmount * stopLossX) /
      (perOrderLots * symbol.contract_size);
    stopForRisk =
      side === "long"
        ? priceForRisk - distance
        : priceForRisk + distance;
  }
  const stopDistanceForRisk =
    stopForRisk !== null && stopForRisk > 0
      ? Math.abs(priceForRisk - stopForRisk)
      : 0;
  const riskPerOrder =
    stopDistanceForRisk *
    perOrderLots *
    (symbol.contract_size > 0 ? symbol.contract_size : 1);
  let ordersToOpen = count;
  // El límite solo actúa cuando el despliegue usa stop en dinero (stopLossX).
  // Con el stop de la estrategia (ATR, swing o porcentaje) se respeta el
  // número de posiciones configurado, como siempre.
  if (stopLossX > 0 && riskPerOrder > 0 && account.equity > 0) {
    const maxRisk = account.equity * 0.12;
    const safe = Math.max(1, Math.floor(maxRisk / riskPerOrder));
    if (safe < ordersToOpen) {
      ordersToOpen = safe;
      await logEvent(
        deploymentId,
        "warn",
        `Protección de cuenta: ${safe} de ${count} órdenes (riesgo ${(safe * riskPerOrder).toFixed(2)} de ${account.equity.toFixed(2)}).`,
      );
    }
  }

  // Se envían todas a la vez para que el bróker las reciba en la misma
  // ráfaga. El puente las ejecuta en serie (MT5 no permite otra cosa), pero
  // desaparece la espera entre una orden y la siguiente.
  const results = await Promise.all(
    Array.from({ length: ordersToOpen }, () =>
      openPosition(
        deploymentId,
        magic,
        strategy,
        sizing,
        account,
        symbol,
        tick,
        side,
        signalBar,
        candles,
        signalIndex,
        closeAtR,
        stopLossX,
        dryRun,
        ordersToOpen,
      ),
    ),
  );
  return results.filter(Boolean).length;
}

/**
 * Recalcula el objetivo de las posiciones abiertas cuando se cambia el cierre
 * por R en la app. Así el TP que se ve en MT5 coincide con el nuevo ajuste.
 */
export async function syncOpenTargets(deploymentId: string): Promise<void> {
  const deployment = await prisma.deployment.findUnique({
    where: { id: deploymentId },
    select: {
      magic: true,
      symbol: true,
      closeAtR: true,
      stopLossX: true,
      mode: true,
      status: true,
      fixedAmount: true,
    },
  });
  if (
    !deployment ||
    deployment.mode !== "live" ||
    (deployment.closeAtR <= 0 && deployment.stopLossX <= 0)
  ) {
    return;
  }

  try {
    const { symbol: info } = await bridgeSymbol(deployment.symbol);
    const { positions } = await bridgePositions({
      magic: deployment.magic,
      symbol: deployment.symbol,
    });
    for (const position of positions) {
      if (!(position.price_open > 0) || !(position.sl > 0)) continue;
      const sign = position.type === 0 ? 1 : -1;
      const side = sign > 0 ? "long" : "short";
      const fixed = toNumber(deployment.fixedAmount);
      const moneyProfitTarget =
        fixed > 0 && deployment.closeAtR > 1
          ? fixed * (deployment.closeAtR - 1)
          : 0;
      const moneyStopTarget =
        fixed > 0 && deployment.stopLossX > 0
          ? fixed * deployment.stopLossX
          : 0;

      let nextSl = position.sl;
      if (moneyStopTarget > 0 && position.volume > 0) {
        const distance =
          moneyStopTarget / (position.volume * info.contract_size);
        const raw =
          side === "long"
            ? position.price_open - distance
            : position.price_open + distance;
        const scale = 10 ** Math.max(0, Math.min(8, info.digits));
        nextSl = Math.round(raw * scale) / scale;
      }

      const tp =
        moneyProfitTarget > 0
          ? moneyTargetPrice(
              position.price_open,
              side,
              moneyProfitTarget,
              position.volume,
              info.contract_size,
              info.digits,
            )
          : riskTargetPrice(
              position.price_open,
              nextSl > 0 ? nextSl : position.sl,
              side,
              deployment.closeAtR,
              info.digits,
            );
      const result = await bridgeModify({
        ticket: position.ticket,
        sl: nextSl,
        tp,
      });
      if (result.ok) {
        await prisma.liveOrder.updateMany({
          where: {
            deploymentId,
            ticket: String(position.ticket),
            status: "open",
          },
          data: { sl: nextSl, tp },
        });
      }
    }
  } catch {
    // Si el puente no responde, el cambio se aplicará a las nuevas órdenes.
  }
}

/**
 * Abre operaciones a mercado de forma manual desde la app, con el tamaño,
 * SL/TP y cierre por porcentaje del despliegue. No espera a una señal.
 */
export async function openDeploymentNow(
  userId: string,
  deploymentId: string,
  side: "long" | "short",
  requested = 0,
): Promise<{ ok: boolean; opened: number; error?: string }> {
  const deployment = await prisma.deployment.findFirst({
    where: { id: deploymentId, userId },
    include: { version: true },
  });
  if (!deployment) {
    return { ok: false, opened: 0, error: "El despliegue no existe." };
  }
  if (deployment.status !== "running") {
    return {
      ok: false,
      opened: 0,
      error: "Inicia el despliegue antes de abrir operaciones.",
    };
  }

  const definition = deployment.version.definition as unknown as Strategy;
  const strategy: Strategy = {
    ...definition,
    symbol: dataSymbolFor(deployment.symbol),
    market: marketForBrokerSymbol(deployment.symbol),
    timeframe: isTimeframe(deployment.timeframe)
      ? deployment.timeframe
      : definition.timeframe,
  };

  try {
    let account: BridgeAccount;
    let symbol: BridgeSymbol;
    let tick: BridgeTick | null = null;

    if (deployment.mode === "live") {
      const health = await bridgeHealth();
      if (!health.terminal.connected) {
        return { ok: false, opened: 0, error: "MT5 no está conectado." };
      }
      if (!health.terminal.trade_allowed) {
        return {
          ok: false,
          opened: 0,
          error:
            "El trading algorítmico está desactivado en MT5. Pulsa «Trading algorítmico».",
        };
      }
      account = health.account;
      if (account.trade_mode !== 0 && !deployment.allowReal) {
        return {
          ok: false,
          opened: 0,
          error:
            "La cuenta conectada es real. Activa «permitir cuenta real» en el despliegue.",
        };
      }

      const info = await bridgeSymbol(deployment.symbol);
      symbol = info.symbol;
      tick = info.tick;
      if (!tick || tick.bid <= 0 || tick.ask <= 0) {
        return { ok: false, opened: 0, error: "Sin precios para el símbolo." };
      }
    } else {
      // La simulación funciona sin MT5: abre posiciones simuladas con los
      // precios del proveedor de datos.
      try {
        const health = await bridgeHealth();
        account =
          health.account.balance > 0 ? health.account : simulatedAccount();
      } catch {
        account = simulatedAccount();
      }
      try {
        const info = await bridgeSymbol(deployment.symbol);
        symbol = info.symbol;
        tick = info.tick;
      } catch {
        symbol = simulatedSymbol(deployment.symbol);
      }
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
      return {
        ok: false,
        opened: 0,
        error: "No hay datos reales para calcular el stop y el objetivo.",
      };
    }
    const candles = loaded.candles;
    const signalIndex = lastClosedIndex(candles, strategy.timeframe);
    if (signalIndex < 2) {
      return {
        ok: false,
        opened: 0,
        error: "No hay suficientes velas cerradas.",
      };
    }
    const signalBar = candles[signalIndex];

    if (deployment.mode === "dry" && (!tick || tick.bid <= 0 || tick.ask <= 0)) {
      tick = tickFromPrice(signalBar.close);
    }
    if (!tick) {
      return { ok: false, opened: 0, error: "Sin precios para el símbolo." };
    }

    const current =
      deployment.mode === "live"
        ? (await bridgePositions({
            magic: deployment.magic,
            symbol: deployment.symbol,
          })).positions.length
        : (await activeDryPositions(deploymentId)).length;
    const maxPositions = Math.max(1, deployment.maxOpenPositions);
    const slots = maxPositions - current;
    if (slots <= 0) {
      return {
        ok: false,
        opened: 0,
        error: `Ya hay ${current}/${maxPositions} posiciones abiertas${
          deployment.mode === "dry" ? " (simuladas)" : ""
        }. Cierra alguna o sube el máximo.`,
      };
    }
    const count = Math.min(slots, requested > 0 ? requested : slots);

    const opened = await openPositions(
      count,
      deploymentId,
      deployment.magic,
      strategy,
      {
        mode: deployment.sizingMode,
        riskPct: deployment.riskPct,
        fixedAmount: toNumber(deployment.fixedAmount),
        fixedLots: deployment.fixedLots,
      },
      account,
      symbol,
      tick,
      side,
      signalBar,
      candles,
      signalIndex,
      deployment.closeAtR,
      deployment.stopLossX ?? 0,
      deployment.mode === "dry",
    );

    if (opened > 0) {
      await setDecision(
        deploymentId,
        `Apertura manual: ${opened} ${side === "long" ? "largos" : "cortos"}`,
      );
    }
    return {
      ok: opened > 0,
      opened,
      error: opened > 0 ? undefined : "No se pudo abrir la operación.",
    };
  } catch (error) {
    return {
      ok: false,
      opened: 0,
      error:
        error instanceof Error ? error.message : "No se pudo abrir la operación.",
    };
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
  return closed.reduce((sum, order) => sum + toNumber(order.pnl), 0);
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
  return closed.reduce((sum, order) => sum + toNumber(order.pnl), 0);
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
      direction:
        deployment.direction === "long" || deployment.direction === "short"
          ? deployment.direction
          : definition.direction,
      ...(deployment.timeFilter
        ? (() => {
            const parsed = timeFilterSchema.safeParse(deployment.timeFilter);
            return parsed.success ? { timeFilter: parsed.data } : {};
          })()
        : {}),
    };

    let account: BridgeAccount;
    let symbol: BridgeSymbol;
    let tick: BridgeTick | null = null;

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

      const info = await bridgeSymbol(deployment.symbol);
      symbol = info.symbol;
      tick = info.tick;
      if (!tick || tick.bid <= 0 || tick.ask <= 0) {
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
    } else {
      // La simulación no depende del terminal: si el puente responde se usan
      // sus especificaciones; si no, se simula con las velas del proveedor.
      try {
        const health = await bridgeHealth();
        account =
          health.account.balance > 0 ? health.account : simulatedAccount();
      } catch {
        account = simulatedAccount();
      }
      try {
        const info = await bridgeSymbol(deployment.symbol);
        symbol = info.symbol;
        tick = info.tick;
      } catch {
        symbol = simulatedSymbol(deployment.symbol);
      }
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

    if (deployment.mode === "dry" && (!tick || tick.bid <= 0 || tick.ask <= 0)) {
      tick = tickFromPrice(lastCandle.close);
    }
    if (!tick) {
      throw new Error("Sin precios para calcular las posiciones.");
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
      signalBar.time !== deployment.lastBarTime.getTime();

    const livePositions =
      deployment.mode === "live"
        ? (await bridgePositions({ magic: deployment.magic, symbol: deployment.symbol }))
            .positions
        : [];

    const positions: ActivePosition[] =
      deployment.mode === "live"
        ? await reconcileLive(
            deploymentId,
            deployment.magic,
            livePositions,
            account,
          )
        : await activeDryPositions(deploymentId);

    const openPnl = positions.reduce((sum, item) => {
      if (item.source === "live") return sum + item.profit;
      return (
        sum +
        dryPnl(
          item.side,
          item.entryPrice,
          item.side === "long" ? tick.bid : tick.ask,
          item.volume,
          symbol,
        )
      );
    }, 0);

    const realized = await realizeDailyLoss(deploymentId);
    const dryRealized =
      deployment.mode === "dry"
        ? (
            await prisma.liveOrder.aggregate({
              where: { deploymentId, status: "closed" },
              _sum: { pnl: true },
            })
          )._sum.pnl
        : null;
    const dryRealizedValue = dryRealized === null ? 0 : toNumber(dryRealized);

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
      deployment.mode === "dry"
        ? account.balance + dryRealizedValue
        : account.balance;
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
      for (const position of positions) {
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

    if (!isNewBar) {
      await setDecision(
        deploymentId,
        `Esperando vela nueva de ${strategy.timeframe.toUpperCase()}`,
      );
      return;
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

    let reverseTo: "long" | "short" | null = null;

    for (const position of positions) {
      // Breakeven y trailing: se calculan con velas ya cerradas y se aplican
      // a cada posición, no solo a la primera.
      if (
        strategy.risk.trailingMode !== "none" ||
        strategy.risk.breakevenEnabled ||
        (strategy.risk.trailingTakeProfitMode ?? "none") !== "none"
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
          nextStop !== null &&
          stopIsTighter(position.sl, nextStop, position.side);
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
                  `Stop/objetivo actualizados (${position.ticket}): SL ${newSl}, TP ${newTp}.`,
                  { sl: newSl, tp: newTp, ticket: position.ticket },
                );
              }
            } catch {
              // Si el bróker rechaza el cambio, los valores anteriores siguen.
            }
          } else {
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
              `Stop/objetivo simulados actualizados (${position.ticket}): SL ${newSl}, TP ${newTp}.`,
              { sl: newSl, tp: newTp, ticket: position.ticket },
            );
          }
        }
      }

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
      const lossTimeExit =
        deployment.lossTimeStopBars > 0 &&
        heldBars >= deployment.lossTimeStopBars &&
        position.profit < 0;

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
          const order = await openOrderForTicket(
            deploymentId,
            position.ticket,
          );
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
              `Salida simulada por ${stopExit === position.sl ? "stop" : "objetivo"} a ${stopExit} (${position.ticket}).`,
            );
          }
        }
      } else if (signalExit || timeExit || lossTimeExit || reverse) {
        const reason = reverse
          ? "reversión"
          : lossTimeExit
            ? "tiempo en pérdida"
            : timeExit
              ? "tiempo"
              : "señal";
        const closed = await closePosition(
          deploymentId,
          position,
          symbol,
          tick,
          reason,
          new Date(signalBar.time),
        );

        if (closed && reverse) {
          reverseTo = isLong ? "short" : "long";
        }
      }
    }

    if (reverseTo) {
      // Si la señal es contraria, se cierran todas y se abre una sola en la
      // dirección nueva. Evita quedarse con dos direcciones a la vez.
      for (const position of positions) {
        await closePosition(
          deploymentId,
          position,
          symbol,
          tick,
          "reversión",
          new Date(signalBar.time),
        );
      }
      const opened = await openPositions(
        Math.max(1, deployment.maxOpenPositions),
        deploymentId,
        deployment.magic,
        strategy,
        {
          mode: deployment.sizingMode,
          riskPct: deployment.riskPct,
          fixedAmount: toNumber(deployment.fixedAmount),
          fixedLots: deployment.fixedLots,
        },
        account,
        symbol,
        tick,
        reverseTo,
        signalBar,
        candles,
        signalIndex,
        deployment.closeAtR,
        deployment.stopLossX ?? 0,
        deployment.mode === "dry",
      );
      await setDecision(
        deploymentId,
        opened === 1
          ? "Reversión ejecutada"
          : `Reversión ejecutada (${opened} órdenes)`,
      );
      return;
    }

    if (deployment.entryMode === "everyCandle") {
      const maxPositions = Math.max(1, deployment.maxOpenPositions);
      const current =
        deployment.mode === "live"
          ? (
              await bridgePositions({
                magic: deployment.magic,
                symbol: deployment.symbol,
              })
            ).positions.length
          : (await activeDryPositions(deploymentId)).length;
      const slots = maxPositions - current;
      if (slots <= 0) {
        await setDecision(
          deploymentId,
          `Máximo de posiciones abiertas (${current}/${maxPositions})`,
        );
        return;
      }
      if (!canTradeTime) {
        await setDecision(deploymentId, "Fuera del filtro horario");
        return;
      }
      const side: "long" | "short" =
        deployment.direction === "long"
          ? "long"
          : deployment.direction === "short"
            ? "short"
            : longEntry
              ? "long"
              : shortEntry
                ? "short"
                : trendSide(
                    candles,
                    indicators as unknown as Record<
                      string,
                      Array<number | null>
                    >,
                    strategy,
                    signalIndex,
                  );

      const opened = await openPositions(
        slots,
        deploymentId,
        deployment.magic,
        strategy,
        {
          mode: deployment.sizingMode,
          riskPct: deployment.riskPct,
          fixedAmount: toNumber(deployment.fixedAmount),
          fixedLots: deployment.fixedLots,
        },
        account,
        symbol,
        tick,
        side,
        signalBar,
        candles,
        signalIndex,
        deployment.closeAtR,
        deployment.stopLossX ?? 0,
        deployment.mode === "dry",
      );
      await setDecision(
        deploymentId,
        opened === 1
          ? "Entrada por vela: 1 orden"
          : `Entrada por vela: ${opened} órdenes`,
      );
      return;
    }

    const maxPositions = Math.max(1, deployment.maxOpenPositions);
    if (positions.length >= maxPositions) {
      await setDecision(
        deploymentId,
        `Máximo de posiciones abiertas (${positions.length}/${maxPositions})`,
      );
      return;
    }

    if (!entryLong && !entryShort) {
      await setDecision(
        deploymentId,
        positions.length > 0
          ? `Posiciones abiertas (${positions.length}/${maxPositions}); sin señal nueva`
          : !canTradeTime
            ? "Fuera del filtro horario"
            : "Sin señal de entrada",
      );
      return;
    }

    const side: "long" | "short" = entryLong ? "long" : "short";
    const count = Math.max(1, maxPositions - positions.length);
    const opened = await openPositions(
      count,
      deploymentId,
      deployment.magic,
      strategy,
      {
        mode: deployment.sizingMode,
        riskPct: deployment.riskPct,
        fixedAmount: toNumber(deployment.fixedAmount),
        fixedLots: deployment.fixedLots,
      },
      account,
      symbol,
      tick,
      side,
      signalBar,
      candles,
      signalIndex,
      deployment.closeAtR,
      deployment.stopLossX ?? 0,
      deployment.mode === "dry",
    );
    await setDecision(
      deploymentId,
      opened <= 0
        ? "No se pudo abrir la orden"
        : opened === 1
          ? "Orden enviada"
          : `${opened} órdenes enviadas`,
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
    .update({
      where: { id: deploymentId },
      data: {
        lastError: "",
        lastDecision: "Mercado cerrado; esperando apertura",
      },
    })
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
    data: {
      status: "error",
      stoppedAt: new Date(),
      lastError: message,
      lastDecision: message,
    },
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
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") return;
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
    where: { status: "running" },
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
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") return;
  const globalForScheduler = globalThis as unknown as {
    __oryonScheduler?: ReturnType<typeof setInterval>;
  };
  if (globalForScheduler.__oryonScheduler) return;

  const timer = setInterval(() => {
    void (async () => {
      try {
        const running = await prisma.deployment.findMany({
          where: { status: "running" },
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

  // La cuota de despliegues se comprueba y se consume al arrancar. En
  // escritorio lo decide la web con el token del PC; el evento es idempotente,
  // así que reiniciar no gasta otra plaza y tocar `startedAt` en la base local
  // no permite saltarse el límite.
  const quota = await consumeQuota(
    deployment.userId,
    "deployments",
    1,
    `deployment:${deploymentId}`,
  );
  if (!quota.allowed) throw new Error(quota.message);

  const health = await bridgeHealth();
  if (!health.terminal.connected) {
    throw new Error("MT5 no está conectado. Abre el terminal e inicia sesión.");
  }
  if (deployment.mode === "live" && !health.terminal.trade_allowed) {
    throw new Error(
      "Activa el trading algorítmico en MT5: pulsa el botón «Trading algorítmico» de la barra de herramientas.",
    );
  }
  if (
    deployment.mode === "live" &&
    health.account.trade_mode !== 0 &&
    !deployment.allowReal
  ) {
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

  await prisma.deployment.update({
    where: { id: deploymentId },
    data: {
      status: "running",
      startedAt: await trustedNow(),
      stoppedAt: null,
      lastError: "",
      lastDecision: "Iniciado; esperando primera vela",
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
      const { symbol, tick } = await bridgeSymbol(deployment.symbol);
      const positions =
        deployment.mode === "live"
          ? (await bridgePositions({ magic: deployment.magic, symbol: deployment.symbol }))
              .positions
          : [];
      const live = positions.map(positionFromBridge);
      const dry =
        deployment.mode === "dry"
          ? await activeDryPositions(deploymentId)
          : [];
      const all = [...live, ...dry];
      if (tick) {
        for (const position of all) {
          await closePosition(
            deploymentId,
            position,
            symbol,
            tick,
            options.reason ?? "detenido",
            null,
          );
        }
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
    data: {
      status: "stopped",
      stoppedAt: new Date(),
      lastDecision: "Detenido",
    },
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
