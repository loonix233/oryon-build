import {
  checkQuota,
  getUsageSummary,
  recordUsage,
  scopedUsageKey,
  usageKindFor,
} from "@/lib/billing/quota";
import type { PlanLimits } from "@/lib/billing/plans";
import { prisma } from "@/lib/db";
import { authorizeRunner } from "@/lib/runner/auth";

/**
 * Cuota autoritativa para la app de escritorio.
 *
 * El PC llama aquí con su token de ejecutor y este servidor decide con la base
 * de datos de la web. La SQLite local solo sirve para la interfaz: editarla no
 * cambia lo que el servidor permite ni lo que ya se ha consumido.
 */

const KEYS: Array<keyof PlanLimits> = [
  "strategies",
  "deployments",
  "backtestsPerMonth",
  "portfolioPerMonth",
  "aiCallsPerMonth",
];

function isKey(value: unknown): value is keyof PlanLimits {
  return typeof value === "string" && KEYS.includes(value as keyof PlanLimits);
}

function amountFrom(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(24, Math.max(1, Math.trunc(value)));
}

export async function POST(request: Request) {
  const auth = await authorizeRunner(request);
  if (!auth.ok) {
    return Response.json(
      { ok: false, error: auth.error },
      { status: auth.status },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = (body ?? {}) as {
    mode?: unknown;
    key?: unknown;
    amount?: unknown;
    eventKey?: unknown;
  };

  const mode = payload.mode;

  if (mode === "summary") {
    return Response.json({
      ok: true,
      summary: await getUsageSummary(auth.userId),
    });
  }

  if (!isKey(payload.key)) {
    return Response.json(
      { ok: false, error: "Cuota desconocida." },
      { status: 400 },
    );
  }
  const key = payload.key;

  if (mode === "check") {
    return Response.json({
      ok: true,
      check: await checkQuota(auth.userId, key, amountFrom(payload.amount)),
    });
  }

  if (mode !== "reserve") {
    return Response.json(
      { ok: false, error: "Modo desconocido." },
      { status: 400 },
    );
  }

  const amount = amountFrom(payload.amount);
  const kind = usageKindFor(key);
  const eventKey =
    typeof payload.eventKey === "string"
      ? payload.eventKey.replace(/[^\w:.-]/g, "").slice(0, 80)
      : "";

  // Un despliegue ya contado puede reiniciarse sin gastar otra plaza aunque el
  // tope esté lleno. El evento es la prueba: no depende de la fila del PC.
  if (eventKey) {
    const scoped = scopedUsageKey(auth.userId, kind, eventKey);
    const existing = await prisma.usageEvent.findUnique({
      where: { eventKey: scoped },
      select: { id: true },
    });
    if (existing) {
      const check = await checkQuota(auth.userId, key, 0);
      return Response.json({
        ok: true,
        already: true,
        check: { ...check, allowed: true },
      });
    }
  }

  const check = await checkQuota(auth.userId, key, amount);
  if (!check.allowed || key === "strategies") {
    return Response.json({ ok: true, check });
  }

  await recordUsage(
    auth.userId,
    kind,
    amount,
    eventKey ? { eventKey } : undefined,
    eventKey || undefined,
  );

  return Response.json({
    ok: true,
    check: { ...check, used: check.used + amount },
  });
}
