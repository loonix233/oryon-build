import { getApiUser } from "@/lib/auth/api";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { runDueMonitors } from "@/lib/monitors/runner";
import { isCronRequest } from "@/lib/security/cron";

export const maxDuration = 60;

/**
 * Ejecuta los monitores vencidos.
 *
 * - Vercel Cron firma con `CRON_SECRET`; el GitHub Action usa
 *   `ORYON_CRON_SECRET`. Se aceptan ambos.
 * - Un usuario con sesión puede lanzar solo los suyos desde la web.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request)) {
    return Response.json(
      { ok: false, error: "Cron no autorizado." },
      { status: 401 },
    );
  }

  await ensureTradingFeatureSchema();
  const results = await runDueMonitors({ limit: 20 });
  return Response.json({ ok: true, ran: results.length, results });
}

export async function POST(request: Request) {
  if (isCronRequest(request)) {
    await ensureTradingFeatureSchema();
    const results = await runDueMonitors({ limit: 20 });
    return Response.json({ ok: true, ran: results.length, results });
  }

  const user = await getApiUser();
  if (!user) {
    return Response.json(
      { ok: false, error: "No autorizado." },
      { status: 401 },
    );
  }

  await ensureTradingFeatureSchema();
  const results = await runDueMonitors({ userId: user.id, limit: 20 });
  return Response.json({ ok: true, ran: results.length, results });
}
