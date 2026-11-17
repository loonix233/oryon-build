import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { getTwoFactorStatus } from "@/lib/auth/two-factor";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const status = await getTwoFactorStatus(user.id);
  return Response.json({ ok: true, ...status });
}
