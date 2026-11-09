import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { testIntegration } from "@/lib/integrations/test";

export const maxDuration = 30;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  const { id } = await context.params;
  const result = await testIntegration(user.id, id);
  return Response.json(
    { ok: result.ok, result },
    { status: result.ok ? 200 : 400 },
  );
}
