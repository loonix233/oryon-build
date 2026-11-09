import { getDemoPreset, runDemoBacktest } from "@/lib/demo/backtest";
import { limitIpAction } from "@/lib/rate-limit";

export const maxDuration = 60;

/** Backtest de demostración público. No requiere cuenta. */
export async function GET(request: Request) {
  const limited = await limitIpAction(
    request,
    "demo-backtest",
    60,
    15 * 60_000,
    "Demasiadas demos desde esta conexión. Espera un momento.",
  );
  if (limited) return limited;

  const key = new URL(request.url).searchParams.get("preset") ?? "ema";
  if (!getDemoPreset(key)) {
    return Response.json(
      { ok: false, error: "Demo no encontrada." },
      { status: 404 },
    );
  }

  try {
    const demo = await runDemoBacktest(key);
    return Response.json(
      { ok: true, demo },
      {
        headers: {
          "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo ejecutar la demo.",
      },
      { status: 502 },
    );
  }
}
