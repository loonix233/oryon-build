import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { deleteStrategy } from "@/lib/persistence/mutations";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const result = await deleteStrategy(user.id, id);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
