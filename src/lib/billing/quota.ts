import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ensureBillingSchema } from "@/lib/billing/schema";
import {
  betaMode,
  quotaLabel,
  type Plan,
  type PlanId,
  type PlanLimits,
} from "@/lib/billing/plans";
import { getEffectivePlan } from "@/lib/billing/subscription";
import {
  isDesktopRuntime,
  remoteCheckQuota,
  remoteConsumeQuota,
  remoteUsageSummary,
} from "@/lib/billing/remote";
import { trustedNow } from "@/lib/time/clock";
import {
  madridDayStart,
  madridMonthStart,
  madridNextDayStart,
} from "@/lib/time/madrid";

/**
 * Ventanas de cuota.
 *
 * Free: todo se reinicia cada día a las 00:00 de Madrid.
 * Planes de pago: todo se reinicia el día 1 de cada mes a esa misma hora.
 */
const DAY_MS = 86_400_000;

interface UsageWindows {
  dayStart: Date;
  monthStart: Date;
  nextDayStart: string;
  nextMonthStart: string;
}

async function usageWindows(now: Date): Promise<UsageWindows> {
  const dayStart = madridDayStart(now);
  const monthStart = madridMonthStart(now);
  return {
    dayStart,
    monthStart,
    nextDayStart: madridNextDayStart(now).toISOString(),
    // 32 días caen siempre en el mes siguiente.
    nextMonthStart: madridMonthStart(
      new Date(monthStart.getTime() + 32 * DAY_MS),
    ).toISOString(),
  };
}

export interface UsageTotals {
  strategies: number;
  deployments: number;
  backtests: number;
  portfolio: number;
  aiCalls: number;
}

export interface UsageSummary {
  planId: PlanId;
  plan: Plan;
  status: string;
  usage: UsageTotals;
  limits: PlanLimits;
  /** Próximo reinicio de cada cuota con ventana (ISO, 00:00 de Madrid). */
  resets: {
    deployments: string;
    backtests: string;
    portfolio: string;
    ai: string;
  };
  /** Hora fiable del servidor (ISO), para calcular cuentas atrás sin el reloj del PC. */
  now: string;
  /** En beta no se bloquea por plan: no hay forma de ampliarlo. */
  beta: boolean;
  /** Plan sin topes (Ultimate): las cuotas no bloquean. */
  unlimited: boolean;
}

export interface QuotaCheck {
  allowed: boolean;
  planId: PlanId;
  plan: Plan;
  key: keyof PlanLimits;
  limit: number;
  used: number;
  /** Cuota diaria/mensual: instante del reinicio (ISO, 00:00 de Madrid). */
  resetAt: string | null;
  /** Milisegundos hasta el reinicio, calculados con el reloj fiable. */
  remainingMs: number | null;
  beta: boolean;
  message: string;
  /** No se pudo verificar con la web (escritorio sin conexión o sin emparejar). */
  offline?: boolean;
}

export type UsageKind =
  | "backtest"
  | "portfolio"
  | "ai"
  | "deployment"
  | "other";

/** Formatea una espera en días, horas y minutos (sin depender del idioma). */
export function formatRemainingTime(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const days = Math.floor(minutes / 1_440);
  const hours = Math.floor((minutes % 1_440) / 60);
  const rest = minutes % 60;
  if (days > 0) return `${days} d ${hours} h`;
  if (hours > 0) return `${hours} h ${rest} min`;
  return `${rest} min`;
}

/**
 * ¿Cabe una unidad más? En beta no se bloquea: Stripe está desactivado y no
 * habría forma de ampliar el plan, así que el tope solo dejaría al usuario sin
 * salida. La cola de cálculos y el rate limit siguen protegiendo el servidor.
 */
export function allowsQuota(input: {
  beta: boolean;
  unlimited?: boolean;
  used: number;
  extra: number;
  limit: number;
}): boolean {
  if (input.beta || input.unlimited) return true;
  return input.used + Math.max(0, input.extra) <= input.limit;
}

function valueFor(key: keyof PlanLimits, usage: UsageTotals): number {
  switch (key) {
    case "strategies":
      return usage.strategies;
    case "deployments":
      return usage.deployments;
    case "backtestsPerMonth":
      return usage.backtests;
    case "portfolioPerMonth":
      return usage.portfolio;
    case "aiCallsPerMonth":
      return usage.aiCalls;
  }
}

export async function getUsageSummary(userId: string): Promise<UsageSummary> {
  // En escritorio manda la web: la copia local de la cuota es solo caché.
  if (isDesktopRuntime()) {
    const remote = await remoteUsageSummary();
    if (remote) {
      // Las estrategias guardadas viven en el PC: su recuento es local. Los
      // límites y el plan siguen viniendo de la web.
      const strategies = await prisma.strategy.count({ where: { userId } });
      return { ...remote, usage: { ...remote.usage, strategies } };
    }
  }
  return getLocalUsageSummary(userId);
}

async function getLocalUsageSummary(userId: string): Promise<UsageSummary> {
  await ensureBillingSchema();
  const effective = await getEffectivePlan(userId);
  const now = await trustedNow();
  const windows = await usageWindows(now);
  // Free reinicia todo a diario; los planes de pago, todo el día 1.
  const free = effective.planId === "free";
  const since = free ? windows.dayStart : windows.monthStart;
  const resetAt = free ? windows.nextDayStart : windows.nextMonthStart;

  const [
    strategies,
    deployments,
    backtests,
    portfolio,
    aiCalls,
  ] = await Promise.all([
    prisma.strategy.count({ where: { userId } }),
    // Cuenta los inicios de despliegue dentro de la ventana del plan. Se usan
    // eventos (no filas de Deployment) para que borrar un despliegue no
    // devuelva la plaza y para que el contador no dependa del reloj local.
    prisma.usageEvent.aggregate({
      where: { userId, kind: "deployment", createdAt: { gte: since } },
      _sum: { amount: true },
    }),
    prisma.usageEvent.aggregate({
      where: { userId, kind: "backtest", createdAt: { gte: since } },
      _sum: { amount: true },
    }),
    prisma.usageEvent.aggregate({
      where: { userId, kind: "portfolio", createdAt: { gte: since } },
      _sum: { amount: true },
    }),
    prisma.usageEvent.aggregate({
      where: { userId, kind: "ai", createdAt: { gte: since } },
      _sum: { amount: true },
    }),
  ]);

  return {
    planId: effective.planId,
    plan: effective.plan,
    status: effective.status,
    usage: {
      strategies,
      deployments: deployments._sum.amount ?? 0,
      backtests: backtests._sum.amount ?? 0,
      portfolio: portfolio._sum.amount ?? 0,
      aiCalls: aiCalls._sum.amount ?? 0,
    },
    limits: effective.plan.limits,
    resets: {
      deployments: resetAt,
      backtests: resetAt,
      portfolio: resetAt,
      ai: resetAt,
    },
    now: now.toISOString(),
    beta: betaMode(),
    unlimited: Boolean(effective.plan.unlimited),
  };
}

export async function checkQuota(
  userId: string,
  key: keyof PlanLimits,
  extra = 0,
): Promise<QuotaCheck> {
  // Escritorio: la decisión la toma la web con el token del PC. Si no se puede
  // preguntar, no se concede: desconectar el cable no puede dar cuota infinita.
  // Las estrategias se cuentan en local (viven en el PC); el resto, en la web.
  if (isDesktopRuntime() && key !== "strategies") {
    const remote = await remoteCheckQuota(key, extra);
    if (remote) return remote;
    return offlineCheck(key, await getLocalUsageSummary(userId));
  }

  const summary = await getUsageSummary(userId);
  const limit = summary.limits[key];
  const used = valueFor(key, summary.usage);
  const beta = summary.beta;
  // En Free todo es diario; en los planes de pago, mensual.
  const monthly = summary.planId !== "free";
  const allowed = allowsQuota({
    beta,
    unlimited: summary.unlimited,
    used,
    extra: Math.max(0, extra),
    limit,
  });

  // Estrategias y despliegues no tienen ventana: son recursos guardados.
  const resetKey: keyof UsageSummary["resets"] | null =
    key === "deployments"
      ? "deployments"
      : key === "backtestsPerMonth"
        ? "backtests"
        : key === "portfolioPerMonth"
          ? "portfolio"
          : key === "aiCallsPerMonth"
            ? "ai"
            : null;
  const resetAt = resetKey ? summary.resets[resetKey] : null;
  const remainingMs = resetAt
    ? Math.max(0, new Date(resetAt).getTime() - new Date(summary.now).getTime())
    : null;

  let message = "";
  if (!allowed) {
    if (monthly && resetAt && remainingMs !== null) {
      message = `Has agotado ${quotaLabel(key, "month")} del plan ${summary.plan.name} (${used}/${limit}). Se renueva en ${formatRemainingTime(remainingMs)}.`;
    } else if (resetAt && remainingMs !== null) {
      message = `Has completado los usos diarios (${used}/${limit} ${quotaLabel(key, "day")}). Podrás volver a usarlo en ${formatRemainingTime(remainingMs)} (a las 00:00, hora peninsular).`;
    } else if (key === "deployments") {
      message = `Has alcanzado el límite de ${limit} despliegues del plan ${summary.plan.name} (${used}/${limit}). Borra uno que ya no uses o mejora el plan para seguir.`;
    } else {
      message = `Has alcanzado el límite de ${quotaLabel(key)} del plan ${summary.plan.name} (${used}/${limit}). Mejora el plan para seguir.`;
    }
  }

  return {
    allowed,
    planId: summary.planId,
    plan: summary.plan,
    key,
    limit,
    used,
    resetAt,
    remainingMs,
    beta,
    message,
  };
}

/** Respuesta sin conexión: nunca se concede por la cara. */
function offlineCheck(
  key: keyof PlanLimits,
  summary: UsageSummary,
): QuotaCheck {
  return {
    allowed: false,
    planId: summary.planId,
    plan: summary.plan,
    key,
    limit: summary.limits[key],
    used: valueFor(key, summary.usage),
    resetAt: null,
    remainingMs: null,
    beta: summary.beta,
    offline: true,
    message:
      "No se pudo verificar tu plan con Oryon (sin conexión o PC sin emparejar). Conéctate a internet y empareja este PC desde la web para seguir.",
  };
}

/** Cuota que corresponde a cada tipo de consumo. */
export function usageKeyForKind(kind: UsageKind): keyof PlanLimits | null {
  switch (kind) {
    case "deployment":
      return "deployments";
    case "backtest":
      return "backtestsPerMonth";
    case "portfolio":
      return "portfolioPerMonth";
    case "ai":
      return "aiCallsPerMonth";
    default:
      return null;
  }
}

export function usageKindFor(key: keyof PlanLimits): UsageKind {
  switch (key) {
    case "deployments":
      return "deployment";
    case "backtestsPerMonth":
      return "backtest";
    case "portfolioPerMonth":
      return "portfolio";
    case "aiCallsPerMonth":
      return "ai";
    default:
      return "other";
  }
}

/**
 * Clave idempotente de un consumo. Incluye usuario y tipo para que dos cosas
 * distintas no choquen y para que nadie pueda reutilizar el evento de otro.
 */
export function scopedUsageKey(
  userId: string,
  kind: string,
  eventKey: string,
): string {
  return `${userId}:${kind}:${eventKey}`;
}

/**
 * Comprueba y consume en una sola operación, antes de ejecutar la acción.
 *
 * En escritorio lo hace el servidor: si el PC cae justo después, la cuota ya
 * está contada. En la web, comprueba y registra con la hora fiable.
 */
export async function consumeQuota(
  userId: string,
  key: keyof PlanLimits,
  amount = 1,
  eventKey?: string,
): Promise<QuotaCheck> {
  if (isDesktopRuntime() && key !== "strategies") {
    const remote = await remoteConsumeQuota(key, amount, eventKey);
    if (remote) return remote;
    return offlineCheck(key, await getLocalUsageSummary(userId));
  }

  // Si este consumo ya se contó (mismo evento), se permite repetirlo sin
  // gastar otra plaza: reiniciar un despliegue sigue funcionando con el tope
  // lleno. El evento vive en la base, no en la fila del despliegue.
  if (eventKey) {
    await ensureBillingSchema();
    const existing = await prisma.usageEvent.findUnique({
      where: {
        eventKey: scopedUsageKey(userId, usageKindFor(key), eventKey),
      },
      select: { id: true },
    });
    if (existing) {
      const quota = await checkQuota(userId, key, 0);
      return { ...quota, allowed: true };
    }
  }

  const quota = await checkQuota(userId, key, amount);
  if (quota.allowed && amount > 0 && key !== "strategies") {
    await recordUsage(
      userId,
      usageKindFor(key),
      amount,
      eventKey ? { eventKey } : undefined,
      eventKey,
    );
  }
  return quota;
}

export function quotaResponse(check: QuotaCheck): Response {
  return Response.json(
    {
      ok: false,
      error: check.message,
      code: check.offline ? "quota_unverified" : "quota_exceeded",
      upgrade: check.planId === "free",
      offline: check.offline === true,
      plan: check.planId,
      quota: {
        key: check.key,
        used: check.used,
        limit: check.limit,
        resetAt: check.resetAt,
        remainingMs: check.remainingMs,
      },
    },
    { status: 402 },
  );
}

export async function recordUsage(
  userId: string,
  kind: UsageKind,
  amount = 1,
  metadata?: Record<string, unknown>,
  eventKey?: string,
): Promise<void> {
  if (amount <= 0) return;

  // En escritorio el consumo se registra en la web: la SQLite local no manda.
  if (isDesktopRuntime()) {
    const key = usageKeyForKind(kind);
    if (key) await remoteConsumeQuota(key, amount, eventKey);
    return;
  }

  try {
    await ensureBillingSchema();
    // Sello de tiempo fiable: si se retrasa el reloj del PC, el evento no cae
    // fuera de la ventana y no regala cuota.
    const createdAt = await trustedNow();
    await prisma.usageEvent.create({
      data: {
        userId,
        kind,
        amount: Math.max(1, Math.trunc(amount)),
        createdAt,
        eventKey: eventKey
          ? scopedUsageKey(userId, kind, eventKey)
          : undefined,
        metadata: metadata
          ? (metadata as Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch {
    // El consumo no puede romper la operación principal. Si choca con la clave
    // idempotente, es que ya estaba contado: no hay nada que hacer.
  }
}

/**
 * Límite diario de la app de escritorio.
 *
 * La app no tiene licencias todavía y corre contra una SQLite local, así que
 * el límite se aplica en sus propias rutas. Es un límite de uso razonable, no
 * un DRM: alguien con acceso al PC y a la base podría borrarlo.
 */
export type DesktopDailyKind = "backtest" | "ai";

export interface DailyQuotaCheck {
  limited: boolean;
  kind: DesktopDailyKind;
  limit: number;
  used: number;
  /** Próxima medianoche de Madrid (ISO), cuando vuelve a haber cupo. */
  resetAt: string | null;
  remainingMs: number | null;
  message: string;
}

const DEFAULT_DAILY_LIMITS: Record<DesktopDailyKind, number> = {
  // 0 = sin tope. La app ya está limitada por el plan (y en beta no hay plan
  // que ampliar) y por la cola de cálculos; un tope de 1 al día impedía
  // repetir un backtest hasta el día siguiente.
  backtest: 0,
  ai: 0,
};

/** Límite configurable: 0 o negativo significa sin límite. */
export function desktopDailyLimit(kind: DesktopDailyKind): number {
  const raw =
    kind === "backtest"
      ? process.env.ORYON_DESKTOP_DAILY_BACKTESTS
      : process.env.ORYON_DESKTOP_DAILY_AI;
  if (!raw || !raw.trim()) return DEFAULT_DAILY_LIMITS[kind];
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0
    ? Math.floor(parsed)
    : DEFAULT_DAILY_LIMITS[kind];
}

export async function checkDesktopDailyQuota(
  userId: string,
  kind: DesktopDailyKind,
): Promise<DailyQuotaCheck> {
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") {
    return {
      limited: false,
      kind,
      limit: 0,
      used: 0,
      resetAt: null,
      remainingMs: null,
      message: "",
    };
  }

  const limit = desktopDailyLimit(kind);
  if (limit <= 0) {
    return {
      limited: false,
      kind,
      limit: 0,
      used: 0,
      resetAt: null,
      remainingMs: null,
      message: "",
    };
  }

  await ensureBillingSchema();
  const now = await trustedNow();
  const start = madridDayStart(now);
  const resetAt = madridNextDayStart(now);
  const remainingMs = Math.max(0, resetAt.getTime() - now.getTime());
  const result = await prisma.usageEvent.aggregate({
    where: { userId, kind, createdAt: { gte: start } },
    _sum: { amount: true },
  });
  const used = result._sum.amount ?? 0;

  if (used < limit) {
    return {
      limited: false,
      kind,
      limit,
      used,
      resetAt: resetAt.toISOString(),
      remainingMs,
      message: "",
    };
  }

  const noun = kind === "backtest" ? "backtests" : "llamadas de IA";
  return {
    limited: true,
    kind,
    limit,
    used,
    resetAt: resetAt.toISOString(),
    remainingMs,
    message: `Has completado los usos diarios de ${noun} (${used}/${limit}). Podrás volver a usarlo en ${formatRemainingTime(remainingMs)} (a las 00:00, hora peninsular).`,
  };
}

export function dailyQuotaResponse(check: DailyQuotaCheck): Response {
  return Response.json(
    {
      ok: false,
      error: check.message,
      code: "desktop_daily_limit",
      quota: {
        kind: check.kind,
        used: check.used,
        limit: check.limit,
        resetAt: check.resetAt,
        remainingMs: check.remainingMs,
      },
    },
    { status: 429 },
  );
}
