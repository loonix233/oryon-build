import type { PriceAlert } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getQuotes, type Quote } from "@/lib/dashboard/quotes";
import { inferMarket } from "@/lib/dashboard/symbols";
import { sendEmail } from "@/lib/email/mailer";
import { toNumber } from "@/lib/money";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { logWarn } from "@/lib/observability/logger";

export const MAX_PRICE_ALERTS = 20;

export type AlertDirection = "long" | "short";
export type AlertTrigger = "tp" | "sl";

export interface PriceAlertInput {
  email: string;
  symbol: string;
  direction: AlertDirection;
  entry?: number | null;
  takeProfit?: number | null;
  stopLoss?: number | null;
}

export interface CheckAlertResult {
  id: string;
  symbol: string;
  price: number | null;
  hit: AlertTrigger | null;
  status: string;
  emailSent: boolean;
  error?: string;
}

export function normalizeSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function positiveNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function validateAlertInput(
  raw: Partial<PriceAlertInput>,
):
  | { ok: true; value: PriceAlertInput }
  | { ok: false; error: string } {
  const email = normalizeEmail(String(raw.email ?? ""));
  if (!email) return { ok: false, error: "El correo no es válido." };

  const symbol = normalizeSymbol(String(raw.symbol ?? ""));
  if (!/^[A-Z0-9][A-Z0-9._/=-]{1,19}$/.test(symbol)) {
    return { ok: false, error: "El símbolo no es válido." };
  }

  const direction = raw.direction === "short" ? "short" : "long";
  const takeProfit = positiveNumber(raw.takeProfit);
  const stopLoss = positiveNumber(raw.stopLoss);
  const entry = positiveNumber(raw.entry);

  if (takeProfit === null && stopLoss === null) {
    return { ok: false, error: "Indica al menos un take profit o un stop loss." };
  }

  if (takeProfit !== null && stopLoss !== null) {
    if (direction === "long" && stopLoss >= takeProfit) {
      return {
        ok: false,
        error: "En largo, el stop loss debe estar por debajo del take profit.",
      };
    }
    if (direction === "short" && takeProfit >= stopLoss) {
      return {
        ok: false,
        error: "En corto, el take profit debe estar por debajo del stop loss.",
      };
    }
  }

  if (entry !== null) {
    if (
      (direction === "long" &&
        stopLoss !== null &&
        takeProfit !== null &&
        (stopLoss >= entry || entry >= takeProfit)) ||
      (direction === "short" &&
        stopLoss !== null &&
        takeProfit !== null &&
        (takeProfit >= entry || entry >= stopLoss))
    ) {
      return {
        ok: false,
        error: "El precio de entrada debe quedar entre el stop loss y el take profit.",
      };
    }
  }

  return {
    ok: true,
    value: { email, symbol, direction, entry, takeProfit, stopLoss },
  };
}

/** Devuelve qué nivel se ha tocado, dando prioridad al stop loss. */
export function evaluateAlert(
  alert: Pick<PriceAlert, "direction" | "takeProfit" | "stopLoss">,
  price: number,
): AlertTrigger | null {
  if (!Number.isFinite(price)) return null;
  const stop = alert.stopLoss === null ? null : toNumber(alert.stopLoss);
  const target =
    alert.takeProfit === null ? null : toNumber(alert.takeProfit);

  if (alert.direction === "short") {
    if (stop !== null && price >= stop) return "sl";
    if (target !== null && price <= target) return "tp";
    return null;
  }

  if (stop !== null && price <= stop) return "sl";
  if (target !== null && price >= target) return "tp";
  return null;
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 8,
  }).format(value);
}

function appUrl(): string {
  return (process.env.ORYON_APP_URL ?? "https://oryonai.es").replace(
    /\/$/,
    "",
  );
}

export async function sendAlertEmail(
  alert: Pick<
    PriceAlert,
    "email" | "symbol" | "direction" | "takeProfit" | "stopLoss"
  >,
  kind: AlertTrigger,
  price: number,
): Promise<void> {
  const levelName = kind === "tp" ? "take profit" : "stop loss";
  const level = kind === "tp" ? alert.takeProfit : alert.stopLoss;
  const side = alert.direction === "short" ? "corto" : "largo";
  const subject = `Oryon · ${alert.symbol} tocó tu ${levelName}`;
  const url = `${appUrl()}/alertas`;
  const text = [
    `${alert.symbol} (${side}) ha tocado tu ${levelName}.`,
    "",
    `Nivel: ${level === null ? "—" : formatPrice(toNumber(level))}`,
    `Precio actual: ${formatPrice(price)}`,
    "",
    `Gestiona o pausa esta alerta: ${url}`,
    "",
    "Aviso automático de Oryon. No es una recomendación de inversión.",
  ].join("\n");

  const delivery = await sendEmail({
    to: alert.email,
    subject,
    text,
    html: `
      <p><strong>${alert.symbol}</strong> (${side}) ha tocado tu <strong>${levelName}</strong>.</p>
      <p>Nivel: <strong>${level === null ? "—" : formatPrice(toNumber(level))}</strong><br />
      Precio actual: <strong>${formatPrice(price)}</strong></p>
      <p><a href="${url}">Gestionar esta alerta</a></p>
      <p style="color:#777;font-size:12px">Aviso automático de Oryon. No es una recomendación de inversión.</p>
    `,
  });

  // Sin SMTP ni Resend el mensaje solo caería en el buzón local y la alerta
  // parecería enviada. Mejor dejar el error visible y que la alerta siga viva.
  if (delivery === "outbox") {
    throw new Error(
      "El correo no está configurado. Guárdalo en Cuenta → Correo y vuelve a comprobar.",
    );
  }
}

export async function listPriceAlerts(userId: string) {
  await ensureTradingFeatureSchema();
  return prisma.priceAlert.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createPriceAlert(
  userId: string,
  raw: Partial<PriceAlertInput>,
) {
  await ensureTradingFeatureSchema();
  const validation = validateAlertInput(raw);
  if (!validation.ok) return validation;

  const active = await prisma.priceAlert.count({
    where: { userId, status: { in: ["active", "paused"] } },
  });
  if (active >= MAX_PRICE_ALERTS) {
    return {
      ok: false as const,
      error: `Puedes tener como máximo ${MAX_PRICE_ALERTS} alertas por cuenta.`,
    };
  }

  const alert = await prisma.priceAlert.create({
    data: {
      userId,
      email: validation.value.email,
      symbol: validation.value.symbol,
      market: inferMarket(validation.value.symbol),
      direction: validation.value.direction,
      entry: validation.value.entry,
      takeProfit: validation.value.takeProfit,
      stopLoss: validation.value.stopLoss,
    },
  });

  return { ok: true as const, alert };
}

export async function updatePriceAlert(
  userId: string,
  id: string,
  input: { status?: "active" | "paused" },
) {
  await ensureTradingFeatureSchema();
  const existing = await prisma.priceAlert.findFirst({
    where: { id, userId },
  });
  if (!existing) return null;

  const updated = await prisma.priceAlert.updateMany({
    where: { id, userId },
    data: {
      status: input.status ?? existing.status,
      ...(input.status === "active"
        ? { triggeredAt: null, triggeredKind: null, lastError: "" }
        : {}),
    },
  });
  if (updated.count === 0) return null;

  return prisma.priceAlert.findFirst({ where: { id, userId } });
}

export async function deletePriceAlert(userId: string, id: string) {
  await ensureTradingFeatureSchema();
  const deleted = await prisma.priceAlert.deleteMany({
    where: { id, userId },
  });
  return deleted.count > 0;
}

async function checkOne(
  alert: PriceAlert,
  quote?: Quote | null,
): Promise<CheckAlertResult> {
  const resolved =
    quote === undefined
      ? (
          await getQuotes([
            {
              symbol: alert.symbol,
              market: alert.market === "crypto" ? "crypto" : "forex",
            },
          ])
        )[0] ?? null
      : quote;
  const price = resolved?.last ?? null;

  if (price === null) {
    const message = "No se pudo obtener el precio de este símbolo.";
    await prisma.priceAlert.update({
      where: { id: alert.id },
      data: { lastCheckedAt: new Date(), lastError: message },
    });
    return {
      id: alert.id,
      symbol: alert.symbol,
      price: null,
      hit: null,
      status: alert.status,
      emailSent: false,
      error: message,
    };
  }

  const hit = evaluateAlert(alert, price);
  if (!hit) {
    await prisma.priceAlert.update({
      where: { id: alert.id },
      data: {
        lastPrice: price,
        lastCheckedAt: new Date(),
        lastError: "",
      },
    });
    return {
      id: alert.id,
      symbol: alert.symbol,
      price,
      hit: null,
      status: alert.status,
      emailSent: false,
    };
  }

  try {
    await sendAlertEmail(alert, hit, price);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo enviar el correo.";
    await prisma.priceAlert.update({
      where: { id: alert.id },
      data: { lastPrice: price, lastCheckedAt: new Date(), lastError: message },
    });
    return {
      id: alert.id,
      symbol: alert.symbol,
      price,
      hit,
      status: alert.status,
      emailSent: false,
      error: message,
    };
  }

  const updated = await prisma.priceAlert.update({
    where: { id: alert.id },
    data: {
      lastPrice: price,
      lastCheckedAt: new Date(),
      status: "triggered",
      triggeredAt: new Date(),
      triggeredKind: hit,
      lastError: "",
    },
  });

  return {
    id: alert.id,
    symbol: alert.symbol,
    price,
    hit,
    status: updated.status,
    emailSent: true,
  };
}

export async function checkUserAlerts(userId: string): Promise<CheckAlertResult[]> {
  await ensureTradingFeatureSchema();
  const alerts = await prisma.priceAlert.findMany({
    where: { userId, status: "active" },
    orderBy: { createdAt: "asc" },
  });
  const results: CheckAlertResult[] = [];
  for (const alert of alerts) {
    results.push(await checkOne(alert));
  }
  return results;
}

export async function checkSingleAlert(
  userId: string,
  id: string,
): Promise<CheckAlertResult | null> {
  await ensureTradingFeatureSchema();
  const alert = await prisma.priceAlert.findFirst({ where: { id, userId } });
  if (!alert) return null;
  return checkOne(alert);
}

export async function checkAllAlerts(
  limit = 500,
  options: { budgetMs?: number } = {},
): Promise<{
  checked: number;
  triggered: number;
  errors: number;
  remaining: number;
}> {
  // El cron de Vercel corta a los 60 s. Se para un poco antes y deja el resto
  // para la siguiente pasada: es mejor un lote corto que una función muerta a
  // mitad de envío.
  const budgetMs = Math.min(Math.max(options.budgetMs ?? 45_000, 5_000), 120_000);
  const deadline = Date.now() + budgetMs;
  await ensureTradingFeatureSchema();
  const alerts = await prisma.priceAlert.findMany({
    where: { status: "active" },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });

  // Una sola consulta por símbolo compartido: antes cada alerta lanzaba su
  // propia petición de cotización y el cron podía superar el tiempo máximo.
  const pairs = new Map<string, { symbol: string; market: "crypto" | "forex" }>();
  for (const alert of alerts) {
    const symbol = alert.symbol.trim().toUpperCase();
    if (!symbol) continue;
    pairs.set(symbol, {
      symbol,
      market: alert.market === "crypto" ? "crypto" : "forex",
    });
  }
  const quotes = await getQuotes([...pairs.values()]);
  const bySymbol = new Map(
    quotes.map((quote) => [quote.symbol.trim().toUpperCase(), quote]),
  );

  let triggered = 0;
  let errors = 0;
  let processed = 0;
  const batchSize = 5;
  for (let index = 0; index < alerts.length; index += batchSize) {
    if (Date.now() > deadline) {
      logWarn("Cron de alertas sin presupuesto: el resto va en la siguiente pasada", {
        processed,
        remaining: alerts.length - processed,
      });
      break;
    }
    const batch = alerts.slice(index, index + batchSize);
    const results = await Promise.all(
      batch.map((alert) =>
        checkOne(
          alert,
          bySymbol.get(alert.symbol.trim().toUpperCase()) ?? null,
        ),
      ),
    );
    for (const result of results) {
      processed += 1;
      if (result.emailSent) triggered += 1;
      if (result.error) errors += 1;
    }
  }

  return {
    checked: processed,
    triggered,
    errors,
    remaining: alerts.length - processed,
  };
}

/**
 * Comprobación automática en la app de escritorio.
 *
 * En Vercel lo hace el cron; en el PC no hay cron, así que este bucle revisa
 * las alertas activas cada minuto mientras Oryon está abierto. Sin esto el
 * usuario tendría que pulsar «Comprobar» a mano para recibir el aviso.
 */
export function ensurePriceAlertRuntime(): void {
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") return;

  const globalForAlerts = globalThis as unknown as {
    __oryonAlertTimer?: ReturnType<typeof setInterval>;
    __oryonAlertRunning?: boolean;
  };
  if (globalForAlerts.__oryonAlertTimer) return;

  const timer = setInterval(() => {
    if (globalForAlerts.__oryonAlertRunning) return;
    globalForAlerts.__oryonAlertRunning = true;
    void checkAllAlerts(200, { budgetMs: 20_000 })
      .catch(() => undefined)
      .finally(() => {
        globalForAlerts.__oryonAlertRunning = false;
      });
  }, 60_000);
  timer.unref?.();
  globalForAlerts.__oryonAlertTimer = timer;
}
