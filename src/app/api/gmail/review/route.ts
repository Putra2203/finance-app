import { z } from "zod";
import { apiError, jsonData } from "@/lib/http";
import type { ReviewItem } from "@/modules/gmail/contracts";
import { ownerRoute } from "@/modules/gmail/http";
import { ownerRpc } from "@/modules/gmail/server";

export async function GET(request: Request) {
  return ownerRoute(async client => {
    const q = new URL(request.url).searchParams;
    const before = q.get("before");
    const beforeId = q.get("beforeId");
    if ((before || beforeId) && (!z.iso.datetime({ offset: true }).safeParse(before).success || !z.uuid().safeParse(beforeId).success)) {
      return apiError(422, "invalid_input", "Paginasi tidak valid.");
    }
    const items = await ownerRpc<ReviewItem[]>(client, "review", { before, beforeId });
    const last = items.at(-1);
    return jsonData(items, 200, items.length === 25 && last ? new URLSearchParams({ before: last.createdAt, beforeId: last.id }).toString() : undefined);
  });
}
