import { apiError, jsonData, readJson } from "@/lib/http";
import { resolution } from "@/modules/gmail/contracts";
import { ownerRoute } from "@/modules/gmail/http";
import { ownerRpc } from "@/modules/gmail/server";
import { uuid } from "@/modules/ledger/domain/contracts";

export async function POST(request: Request, context: RouteContext<"/api/gmail/review/[id]/resolve">) {
  return ownerRoute(async client => {
    const { id } = await context.params;
    if (!uuid.safeParse(id).success) return apiError(404, "not_found", "Catatan tidak ditemukan.");
    const input = await readJson(request, resolution);
    if ("response" in input) return input.response;
    return jsonData(await ownerRpc(client, "resolve", { ...input.data, id }));
  }, request);
}
