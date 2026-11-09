import { getApiUser } from "@/lib/auth/api";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { runDueMonitors } from "@/lib/monitors/runner";

export const maxDuration = 60;

function cronSecret(): string {
  return (
    process.env.ORYON_CRON_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    ""
  );
}

function authorized(request: Request): boolean {
  const secret = cronSecret();
  if (!secret) return false;
  const header =
    request.headers.get("authorization") ?? request.headers.get("x-oryon-cron");
  const token = header?.startsWith("Bearer ")
    ? header.slice("Bearer ".length).trim()
    : header?.trim();
  return token === secret;
}

/**
 * Ejecuta los monitores vencidos.
 *
 * - Vercel Cron llama con `Authorization: Bearer $CRON_SECRET`.
 * - Un usuario con sesión puede lanzar solo los suyos desde la web.
 */
export async function GET(request: Request) {
  if (!authorized(request)) {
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
  if (authorized(request)) {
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
