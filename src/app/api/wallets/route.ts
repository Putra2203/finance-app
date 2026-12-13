import { jsonData } from "@/lib/http";
import { walletCreate } from "@/modules/ledger/domain/contracts";
import { ledgerReadRoute, ledgerWriteRoute } from "@/modules/ledger/domain/http";
import { readLedger } from "@/modules/ledger/domain/views";

export async function GET() {
  return ledgerReadRoute(async (client) => jsonData(await readLedger(client, "wallets")));
}
export async function POST(request: Request) {
  return ledgerWriteRoute(request, walletCreate, (body) => ({ operation: "wallet.create", payload: body }), { status: 201 });
}
