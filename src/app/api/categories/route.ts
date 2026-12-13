import { jsonData } from "@/lib/http";
import { categoryCreate } from "@/modules/ledger/domain/contracts";
import { ledgerReadRoute, ledgerWriteRoute } from "@/modules/ledger/domain/http";
import { readLedger } from "@/modules/ledger/domain/views";

export async function GET() {
  return ledgerReadRoute(async (client) => jsonData(await readLedger(client, "categories")));
}
export async function POST(request: Request) {
  return ledgerWriteRoute(request, categoryCreate, (body) => ({ operation: "category.create", payload: body }), { status: 201 });
}
