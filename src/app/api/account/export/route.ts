import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  accountExportSelect,
  buildAccountExport,
} from "@/lib/account/export";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const data = await prisma.user.findUnique({
    where: { id: user.id },
    select: accountExportSelect,
  });

  if (!data) {
    return Response.json(
      { ok: false, error: "La cuenta ya no existe." },
      { status: 404 },
    );
  }

  const body = JSON.stringify(buildAccountExport(data), null, 2);
  const stamp = new Date().toISOString().slice(0, 10);

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="oryon-cuenta-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
