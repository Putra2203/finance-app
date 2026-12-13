import { categoryUpdate } from "@/modules/ledger/domain/contracts";
import { ledgerWriteRoute } from "@/modules/ledger/domain/http";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return ledgerWriteRoute(request, categoryUpdate, (body) => ({ operation: "category.update", payload: { ...body, id } }), { id });
}
