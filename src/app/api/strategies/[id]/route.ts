import { deleteStrategy } from "@/lib/persistence/mutations";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await deleteStrategy(id);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
