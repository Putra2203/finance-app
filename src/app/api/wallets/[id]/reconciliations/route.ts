import { jsonData } from "@/lib/http";
import { reconciliationCommand } from "@/modules/ledger/domain/contracts";
import { ledgerReadRoute, ledgerWriteRoute } from "@/modules/ledger/domain/http";
import { readLedger } from "@/modules/ledger/domain/views";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  return ledgerReadRoute(async (client) => jsonData(await readLedger(client, "reconciliations", { id })), id);
}
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return ledgerWriteRoute(request, reconciliationCommand, (body) => ({
    operation: "observationId" in body ? "reconciliation.adjust" : "reconciliation.compare", payload: { ...body, id },
  }), { id, status: 201 });
}
