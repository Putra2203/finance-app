import { jsonData } from "@/lib/http";
import { walletUpdate } from "@/modules/ledger/domain/contracts";
import { ledgerReadRoute, ledgerWriteRoute } from "@/modules/ledger/domain/http";
import { readLedger } from "@/modules/ledger/domain/views";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  return ledgerReadRoute(async (client) => jsonData(await readLedger(client, "wallet", { id })), id);
}
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  return ledgerWriteRoute(request, walletUpdate, (body) => ({
    operation: "archive" in body ? "wallet.archive" : "wallet.update", payload: { ...body, id },
  }), { id });
}
