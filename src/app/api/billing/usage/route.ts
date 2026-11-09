import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { getUsageSummary } from "@/lib/billing/quota";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  const summary = await getUsageSummary(user.id);
  return Response.json({ ok: true, ...summary });
}
