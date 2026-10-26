import { listAiProposals } from "@/lib/ai/proposals";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { proposals, stats } = await listAiProposals(user.id);

  return Response.json({ ok: true, proposals, stats });
}
