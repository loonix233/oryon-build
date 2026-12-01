import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { executeStoredSignal } from "@/lib/telegram/execute-stored";
import type { TradeSizing } from "@/lib/telegram/ingest";

/**
 * Ejecuta una señal concreta en MetaTrader (botón de la bandeja).
 *
 * El cuerpo es opcional: `{ mode: "lots" | "money", value: number }`.
 * Sin cuerpo se usa el % de riesgo de los ajustes.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;

  const body = (await request.json().catch(() => null)) as
    | { mode?: unknown; value?: unknown }
    | null;

  let sizing: TradeSizing | null = null;
  if (body && body.mode !== undefined) {
    const value = Number(body.value);
    if (!Number.isFinite(value) || value <= 0) {
      return Response.json(
        {
          ok: false,
          error:
            body.mode === "lots"
              ? "Indica un volumen en lotes mayor que cero."
              : "Indica un importe a arriesgar mayor que cero.",
        },
        { status: 400 },
      );
    }
    if (body.mode === "lots") sizing = { mode: "lots", lots: value };
    else if (body.mode === "money") sizing = { mode: "money", money: value };
    else {
      return Response.json(
        { ok: false, error: "Tamaño no válido: elige lotes o dinero." },
        { status: 400 },
      );
    }
  }

  const result = await executeStoredSignal(user.id, id, {
    ignoreThreshold: true,
    sizing,
  });

  const message = result.ok
    ? `Ejecutada en MetaTrader${
        result.ticket
          ? ` (ticket ${result.ticket}${
              result.volume ? `, ${result.volume} lotes` : ""
            })`
          : ""
      }.`
    : `No ejecutada: ${result.error ?? "motivo desconocido"}.`;

  return Response.json(
    {
      ok: result.ok,
      error: message,
      ticket: result.ticket,
      volume: result.volume,
      message,
    },
    { status: result.ok ? 200 : 400 },
  );
}
