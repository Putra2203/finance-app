import { transactionReversal } from "@/modules/ledger/domain/contracts";
import { ledgerWriteRoute } from "@/modules/ledger/domain/http";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return ledgerWriteRoute(request, transactionReversal, (body) => ({ operation: "transaction.reverse", payload: { ...body, id } }), { id, status: 201 });
}
