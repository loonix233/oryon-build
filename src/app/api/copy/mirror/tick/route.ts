import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { ensureMirrorRuntime, runMirrorTick } from "@/lib/copy/mirror";

export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  ensureMirrorRuntime();
  const result = await runMirrorTick(user.id);
  return Response.json(result, { status: result.ok ? 200 : 502 });
}
