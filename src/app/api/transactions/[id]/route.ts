import { jsonData } from "@/lib/http";
import { transactionCorrection } from "@/modules/ledger/domain/contracts";
import { ledgerReadRoute, ledgerWriteRoute } from "@/modules/ledger/domain/http";
import { readLedger } from "@/modules/ledger/domain/views";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  return ledgerReadRoute(async (client) => jsonData(await readLedger(client, "transaction", { id })), id);
}
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  return ledgerWriteRoute(request, transactionCorrection, (body) => ({ operation: "transaction.correct", payload: { ...body, id } }), { id });
}
