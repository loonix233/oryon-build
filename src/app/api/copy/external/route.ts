import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { bridgeAccount, bridgeClose } from "@/lib/live/bridge";

/**
 * Posiciones abiertas en la cuenta que no llevan la firma (`magic`) de un
 * despliegue de Oryon: normalmente son las que copia MetaTrader 5 con una
 * suscripción de señales, o las abiertas a mano.
 */
export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const [deployments, account] = await Promise.all([
    prisma.deployment.findMany({
      where: { userId: user.id },
      select: { magic: true, symbol: true },
    }),
    bridgeAccount(),
  ]);

  const own = new Set(deployments.map((deployment) => deployment.magic));

  const positions = account.positions.map((position) => ({
    ticket: String(position.ticket),
    symbol: position.symbol,
    side: position.type === 0 ? ("long" as const) : ("short" as const),
    volume: position.volume,
    entryPrice: position.price_open,
    profit: position.profit,
    sl: position.sl,
    tp: position.tp,
    magic: position.magic,
    openedAt: position.time ? new Date(position.time * 1000).toISOString() : null,
    external: !own.has(position.magic),
  }));

  return Response.json({
    ok: true,
    account: {
      login: account.account.login,
      server: account.account.server,
      currency: account.account.currency,
      equity: account.account.equity,
      balance: account.account.balance,
    },
    positions,
    external: positions.filter((position) => position.external),
  });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as { ticket?: unknown };
  const ticket =
    typeof payload.ticket === "string" || typeof payload.ticket === "number"
      ? String(payload.ticket)
      : "";

  if (!ticket) {
    return Response.json(
      { ok: false, error: "Falta el ticket de la posición." },
      { status: 400 },
    );
  }

  // Solo se puede cerrar lo que existe ahora mismo en la cuenta conectada.
  const account = await bridgeAccount();
  const position = account.positions.find(
    (candidate) => String(candidate.ticket) === ticket,
  );
  if (!position) {
    return Response.json(
      { ok: false, error: "Esa posición ya no está abierta." },
      { status: 404 },
    );
  }

  try {
    const result = await bridgeClose({ ticket });
    const closed = result.closed[0];
    if (!closed?.ok) {
      return Response.json(
        {
          ok: false,
          error: `El bróker rechazó el cierre: ${closed?.comment ?? "sin detalle"}.`,
        },
        { status: 502 },
      );
    }
    return Response.json({ ok: true, closed });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "No se pudo cerrar la posición.",
      },
      { status: 502 },
    );
  }
}
