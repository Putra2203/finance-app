import { apiError, jsonData } from "@/lib/http";
import { filtersSchema, transactionCreate } from "@/modules/ledger/domain/contracts";
import { ledgerReadRoute, ledgerWriteRoute } from "@/modules/ledger/domain/http";
import { listTransactions } from "@/modules/ledger/domain/views";

export async function GET(request: Request) {
  return ledgerReadRoute(async (client) => {
    const filters = filtersSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!filters.success) return apiError(422, "invalid_filters", "Periksa kembali filter transaksi.");
    const { items, nextCursor } = await listTransactions(client, filters.data);
    return jsonData(items, 200, nextCursor);
  });
}
export async function POST(request: Request) {
  return ledgerWriteRoute(request, transactionCreate, (body) => ({ operation: "transaction.create", payload: body }), { status: 201 });
}
