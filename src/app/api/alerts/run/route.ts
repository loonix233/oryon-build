import { checkAllAlerts } from "@/lib/alerts/price-alerts";

function authorized(request: Request): boolean {
  const secret =
    process.env.ORYON_CRON_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    "";
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const bearer = header.replace(/^Bearer\s+/i, "").trim();
  const query = new URL(request.url).searchParams.get("secret") ?? "";
  return bearer === secret || query === secret;
}

async function run(request: Request) {
  if (!authorized(request)) {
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
