import { checkAllAlerts } from "@/lib/alerts/price-alerts";
import { isCronRequest } from "@/lib/security/cron";

export const maxDuration = 60;

async function run(request: Request) {
  if (!isCronRequest(request)) {
    return Response.json(
      { ok: false, error: "No autorizado." },
      { status: 401 },
    );
  }

  const summary = await checkAllAlerts();
  return Response.json({ ok: true, ...summary });
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
