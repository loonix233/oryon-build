/**
 * Espejo real de copy trading.
 *
 * Arquitectura:
 *  - Puente 8766 (modo origen): cuenta del trader con contraseña de inversor,
 *    solo lectura. Oryon lee sus posiciones.
 *  - Puente 8765 (modo trade): cuenta destino del usuario. Aquí se envían las
 *    órdenes con `magic` propio para no confundirlas con lo copiado por MQL5.
 *
 * La contraseña de inversor no se guarda en la base de datos: vive en
 * `.env.source`. Aquí solo se guarda la decisión, el tamaño y los tickets.
 *
 * La lógica de planificación (`copyVolume`, `planMirror`) es pura para poder
 * probarla sin terminal ni cuenta.
 */

import { prisma } from "@/lib/db";
import {
  bridgeAccount,
  bridgeClose,
  bridgeDeals,
  bridgeOrder,
  bridgeSymbol,
} from "@/lib/live/bridge";
import { sourceSnapshot } from "@/lib/copy/source";
import { MIRROR_MAGIC } from "@/lib/live/magics";
import { fireNotification } from "@/lib/notifications";

export { MIRROR_MAGIC };
const MIN_VOLUME = 0.01;
const RUNTIME_MS = 5_000;

export type MirrorSide = "long" | "short";

export interface SourceRow {
  ticket: string;
  symbol: string;
  side: MirrorSide;
  volume: number;
  sl: number;
  price: number;
}

export interface OpenMirrorRow {
  sourceTicket: string;
  destTicket: string;
  symbol: string;
}

export interface CopyPlan {
  closes: Array<{
    sourceTicket: string;
    destTicket: string;
    reason: "origen cerrado" | "destino cerrado";
  }>;
  opens: Array<{
    sourceTicket: string;
    symbol: string;
    side: MirrorSide;
    volume: number;
  }>;
  skipped: Array<{ sourceTicket: string; symbol: string; reason: string }>;
}

function floorVolume(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const floored = Math.floor(value * 100 + 1e-9) / 100;
  return floored >= MIN_VOLUME ? floored : 0;
}

/**
 * Lote a copiar. Nunca supera la proporción de equity entre cuentas; si el
 * origen tiene stop, además limita el riesgo por operación al `riskPct`.
 */
export function copyVolume(input: {
  sourceVolume: number;
  sourceEquity: number;
  destEquity: number;
  price: number;
  sl: number;
  contractSize: number;
  riskPct: number;
}): number {
  const {
    sourceVolume,
    sourceEquity,
    destEquity,
    price,
    sl,
    contractSize,
    riskPct,
  } = input;

  if (
    sourceVolume <= 0 ||
    sourceEquity <= 0 ||
    destEquity <= 0 ||
    contractSize <= 0
  ) {
    return 0;
  }

  const ratio = destEquity / sourceEquity;
  const proportional = sourceVolume * ratio;

  let volume = proportional;
  const distance = Math.abs(price - sl);
  if (sl > 0 && distance > 0 && riskPct > 0) {
    const riskVolume =
      ((destEquity * riskPct) / 100) / (distance * contractSize);
    volume = Math.min(proportional, riskVolume);
  }

  return floorVolume(volume);
}

/**
 * Decide qué abrir y cerrar sin tocar el terminal. `openOrders` son las filas
 * con estado abierto; `destTicket` vacío significa que la orden falló antes.
 */
export function planMirror(input: {
  source: SourceRow[];
  openOrders: OpenMirrorRow[];
  destTickets: string[];
  sourceEquity: number;
  destEquity: number;
  riskPct: number;
  maxPositions: number;
  contractSizes: Record<string, number>;
}): CopyPlan {
  const {
    source,
    openOrders,
    destTickets,
    sourceEquity,
    destEquity,
    riskPct,
    maxPositions,
    contractSizes,
  } = input;

  const sourceByTicket = new Map(source.map((row) => [row.ticket, row]));
  const destSet = new Set(destTickets);
  const tracked = new Set(openOrders.map((order) => order.sourceTicket));

  const closes: CopyPlan["closes"] = [];
  for (const order of openOrders) {
    if (!sourceByTicket.has(order.sourceTicket)) {
      closes.push({
        sourceTicket: order.sourceTicket,
        destTicket: order.destTicket,
        reason: "origen cerrado",
      });
    } else if (order.destTicket && !destSet.has(order.destTicket)) {
      closes.push({
        sourceTicket: order.sourceTicket,
        destTicket: order.destTicket,
        reason: "destino cerrado",
      });
    }
  }

  const closing = new Set(closes.map((close) => close.sourceTicket));
  const stillOpen = openOrders.filter(
    (order) => !closing.has(order.sourceTicket),
  ).length;
  let slots = Math.max(0, maxPositions - stillOpen);

  const opens: CopyPlan["opens"] = [];
  const skipped: CopyPlan["skipped"] = [];

  for (const row of source) {
    if (tracked.has(row.ticket)) continue;

    const contractSize = contractSizes[row.symbol] ?? 0;
    if (contractSize <= 0) {
      skipped.push({
        sourceTicket: row.ticket,
        symbol: row.symbol,
        reason: "símbolo no disponible en tu bróker",
      });
      continue;
    }

    if (slots <= 0) {
      skipped.push({
        sourceTicket: row.ticket,
        symbol: row.symbol,
        reason: "límite de posiciones alcanzado",
      });
      continue;
    }

    const volume = copyVolume({
      sourceVolume: row.volume,
      sourceEquity,
      destEquity,
      price: row.price,
      sl: row.sl,
      contractSize,
      riskPct,
    });

    if (volume <= 0) {
      skipped.push({
        sourceTicket: row.ticket,
        symbol: row.symbol,
        reason: "lote por debajo del mínimo",
      });
      continue;
    }

    opens.push({
      sourceTicket: row.ticket,
      symbol: row.symbol,
      side: row.side,
      volume,
    });
    slots -= 1;
  }

  return { closes, opens, skipped };
}

export interface MirrorTickResult {
  ok: boolean;
  enabled: boolean;
  opened: number;
  closed: number;
  skipped: number;
  skippedReasons: string[];
  error?: string;
}

const globalForMirror = globalThis as unknown as {
  __oryonMirror?: {
    timer: ReturnType<typeof setInterval> | null;
    running: boolean;
  };
};

const state =
  globalForMirror.__oryonMirror ??
  (globalForMirror.__oryonMirror = { timer: null, running: false });

async function closeAllMirrored(
  linkId: string,
  orders: Array<{ id: string; destTicket: string; sourceTicket: string }>,
): Promise<number> {
  let closed = 0;
  for (const order of orders) {
    if (!order.destTicket) {
      await prisma.mirrorOrder.update({
        where: { id: order.id },
        data: { status: "closed", closedAt: new Date() },
      });
      continue;
    }

    try {
      const result = await bridgeClose({ ticket: order.destTicket });
      const ok = result.closed[0]?.ok ?? false;
      await prisma.mirrorOrder.update({
        where: { id: order.id },
        data: {
          status: ok ? "closed" : "error",
          closedAt: ok ? new Date() : null,
          error: ok ? "" : (result.closed[0]?.comment ?? "cierre rechazado"),
        },
      });
      if (ok) closed += 1;
    } catch (error) {
      await prisma.mirrorOrder.update({
        where: { id: order.id },
        data: {
          error: error instanceof Error ? error.message : "cierre fallido",
        },
      });
    }
  }
  return closed;
}

/**
 * Detiene el espejo y cierra las posiciones replicadas. No borra el enlace ni
 * el historial: se puede volver a activar más tarde.
 */
export async function stopMirror(
  userId: string,
  reason = "espejo detenido",
): Promise<{ disabled: boolean; closed: number; errors: string[] }> {
  const link = await prisma.mirrorLink.findUnique({
    where: { userId },
    include: {
      orders: {
        where: { status: "open" },
        select: { id: true, destTicket: true, sourceTicket: true },
      },
    },
  });

  if (!link) return { disabled: false, closed: 0, errors: [] };

  const closed = await closeAllMirrored(link.id, link.orders);

  await prisma.mirrorLink.update({
    where: { id: link.id },
    data: { enabled: false, lastError: reason },
  });

  const failed = await prisma.mirrorOrder.findMany({
    where: { linkId: link.id, status: "error" },
    select: { error: true },
    orderBy: { openedAt: "desc" },
    take: 5,
  });

  return {
    disabled: true,
    closed,
    errors: failed.map((row) => row.error).filter(Boolean),
  };
}

export async function runMirrorTick(userId: string): Promise<MirrorTickResult> {
  const link = await prisma.mirrorLink.findUnique({ where: { userId } });
  const empty: MirrorTickResult = {
    ok: true,
    enabled: false,
    opened: 0,
    closed: 0,
    skipped: 0,
    skippedReasons: [],
  };

  if (!link || !link.enabled) return empty;
  if (state.running) {
    return { ...empty, ok: false, enabled: true, error: "Ya hay un tick en curso." };
  }

  state.running = true;
  try {
    const [source, dest, dbOrders] = await Promise.all([
      sourceSnapshot(),
      bridgeAccount(),
      prisma.mirrorOrder.findMany({
        where: { linkId: link.id, status: "open" },
      }),
    ]);

    if (dest.account.trade_mode !== 0 && !link.allowReal) {
      throw new Error(
        "La cuenta destino es real. Activa «Permitir cuenta real» para copiar.",
      );
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const deals = await bridgeDeals({
      magic: MIRROR_MAGIC,
      since: startOfDay.getTime() / 1000,
      limit: 500,
    });
    const realized = deals.deals.reduce(
      (total, deal) => total + deal.profit + deal.commission + deal.swap,
      0,
    );
    const lossLimit = -Math.abs(
      (dest.account.balance * link.maxDailyLossPct) / 100,
    );

    if (realized <= lossLimit && lossLimit < 0) {
      const closed = await closeAllMirrored(link.id, dbOrders);
      const stopMessage = `Límite de pérdida diaria alcanzado (${realized.toFixed(2)} ${dest.account.currency}). Espejo detenido.`;
      await prisma.mirrorLink.update({
        where: { id: link.id },
        data: {
          enabled: false,
          lastTickAt: new Date(),
          lastError: stopMessage,
        },
      });
      fireNotification(userId, {
        type: "daily_loss",
        title: "Límite diario del espejo alcanzado",
        body: stopMessage,
        severity: "critical",
        url: "/copy",
        data: { realized, currency: dest.account.currency },
      });
      return {
        ...empty,
        ok: false,
        enabled: false,
        closed,
        error: "Límite de pérdida diaria alcanzado. Espejo detenido.",
      };
    }

    const sourceRows: SourceRow[] = source.positions.map((position) => ({
      ticket: String(position.ticket),
      symbol: position.symbol,
      side: position.type === 0 ? "long" : "short",
      volume: position.volume,
      sl: position.sl,
      price: position.price_open,
    }));

    const symbols = [...new Set(sourceRows.map((row) => row.symbol))];
    const contractSizes: Record<string, number> = {};
    const unavailable = new Set<string>();

    await Promise.all(
      symbols.map(async (symbol) => {
        try {
          const info = await bridgeSymbol(symbol);
          contractSizes[symbol] = info.symbol.contract_size;
        } catch {
          unavailable.add(symbol);
        }
      }),
    );

    for (const row of sourceRows) {
      if (unavailable.has(row.symbol)) contractSizes[row.symbol] = 0;
    }

    const plan = planMirror({
      source: sourceRows,
      openOrders: dbOrders.map((order) => ({
        sourceTicket: order.sourceTicket,
        destTicket: order.destTicket,
        symbol: order.symbol,
      })),
      destTickets: dest.positions.map((position) => String(position.ticket)),
      sourceEquity: source.account.equity,
      destEquity: dest.account.equity,
      riskPct: link.riskPct,
      maxPositions: link.maxPositions,
      contractSizes,
    });

    let closed = 0;
    let opened = 0;
    const errors: string[] = [];

    for (const close of plan.closes) {
      const row = dbOrders.find(
        (order) => order.sourceTicket === close.sourceTicket,
      );
      if (!row) continue;

      if (!close.destTicket) {
        await prisma.mirrorOrder.update({
          where: { id: row.id },
          data: { status: "closed", closedAt: new Date() },
        });
        closed += 1;
        continue;
      }

      try {
        const result = await bridgeClose({ ticket: close.destTicket });
        const ok = result.closed[0]?.ok ?? false;
        await prisma.mirrorOrder.update({
          where: { id: row.id },
          data: {
            status: ok ? "closed" : "error",
            closedAt: ok ? new Date() : null,
            error: ok ? "" : (result.closed[0]?.comment ?? "cierre rechazado"),
          },
        });
        if (ok) closed += 1;
        else errors.push(`Cerrar ${close.destTicket}: cierre rechazado.`);
      } catch (error) {
        errors.push(
          `Cerrar ${close.destTicket}: ${
            error instanceof Error ? error.message : "fallo"
          }`,
        );
      }
    }

    for (const open of plan.opens) {
      try {
        const result = await bridgeOrder({
          symbol: open.symbol,
          side: open.side === "long" ? "buy" : "sell",
          volume: open.volume,
          magic: MIRROR_MAGIC,
          comment: `oryon-mirror:${open.sourceTicket}`.slice(0, 31),
          deviation: 30,
        });

        if (!result.ok) {
          errors.push(`${open.symbol}: ${result.comment || "orden rechazada"}`);
          continue;
        }

        await prisma.mirrorOrder.upsert({
          where: {
            linkId_sourceTicket: {
              linkId: link.id,
              sourceTicket: open.sourceTicket,
            },
          },
          create: {
            linkId: link.id,
            sourceTicket: open.sourceTicket,
            sourceSymbol: open.symbol,
            symbol: open.symbol,
            side: open.side,
            volume: result.volume || open.volume,
            destTicket: result.ticket,
          },
          update: {
            status: "open",
            destTicket: result.ticket,
            symbol: open.symbol,
            side: open.side,
            volume: result.volume || open.volume,
            error: "",
            openedAt: new Date(),
            closedAt: null,
          },
        });
        opened += 1;
      } catch (error) {
        errors.push(
          `${open.symbol}: ${
            error instanceof Error ? error.message : "orden fallida"
          }`,
        );
      }
    }

    const lastError = errors.slice(0, 2).join(" · ");
    await prisma.mirrorLink.update({
      where: { id: link.id },
      data: {
        lastTickAt: new Date(),
        lastError,
      },
    });

    // Solo se avisa cuando aparece un error nuevo, no en cada tick.
    if (errors[0] && errors[0] !== link.lastError) {
      fireNotification(userId, {
        type: "order_rejected",
        title: "Orden del espejo rechazada",
        body: errors[0],
        severity: "warning",
        url: "/copy",
        data: { errors: errors.slice(0, 3) },
      });
    }

    return {
      ok: errors.length === 0,
      enabled: true,
      opened,
      closed,
      skipped: plan.skipped.length,
      skippedReasons: [
        ...new Set(plan.skipped.map((skip) => skip.reason)),
        ...errors,
      ].slice(0, 4),
      error: errors[0],
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Fallo al ejecutar el espejo.";
    await prisma.mirrorLink.update({
      where: { id: link.id },
      data: { lastTickAt: new Date(), lastError: message.slice(0, 500) },
    });
    return { ...empty, ok: false, enabled: true, error: message };
  } finally {
    state.running = false;
  }
}

/** Arranca el bucle del espejo una sola vez por proceso. */
export function ensureMirrorRuntime(): void {
  if (state.timer) return;

  state.timer = setInterval(async () => {
    if (state.running) return;

    try {
      const links = await prisma.mirrorLink.findMany({
        where: { enabled: true },
        select: { userId: true },
      });
      for (const link of links) {
        if (state.running) break;
        await runMirrorTick(link.userId);
      }
    } catch {
      // El siguiente tick reintenta; el error queda en la fila del enlace.
    }
  }, RUNTIME_MS);

  (state.timer as unknown as { unref?: () => void }).unref?.();
}
