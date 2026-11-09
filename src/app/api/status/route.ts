import { getServiceStatus } from "@/lib/trust/status";

/** Estado público del servicio para la página y para monitores. */
export async function GET() {
  const status = await getServiceStatus();
  return Response.json(
    { ok: true, ...status },
    { headers: { "Cache-Control": "no-store" } },
  );
}
