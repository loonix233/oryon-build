import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";

/** Devuelve el informe HTML original de MetaTrader 5. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; jobId: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id, jobId } = await params;

  const run = await prisma.testerRun.findFirst({
    where: {
      jobId,
      job: { userId: user.id, version: { strategyId: id } },
    },
    select: { reportHtml: true },
  });

  if (!run || !run.reportHtml) {
    return new Response("No hay informe para esta prueba.", { status: 404 });
  }

  return new Response(run.reportHtml, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `inline; filename="oryon-${jobId}.html"`,
    },
  });
}
