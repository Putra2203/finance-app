import { z, type ZodType } from "zod";
import { apiError, readJson, requireSameOrigin, jsonData } from "@/lib/http";
import { commandKey, ledgerReadRoute } from "@/modules/ledger/domain/http";
import { readBudget, writeBudget } from "./server";

export function budgetRead(request: Request, view: "dashboard" | "current" | "policies") {
  return ledgerReadRoute(async (client) => {
    const value = new URL(request.url).searchParams.get("on");
    if (value !== null && !z.iso.date().safeParse(value).success) return apiError(422, "invalid_date", "Tanggal tidak valid.");
    const data = await readBudget(client, value ?? undefined);
    if (view === "current") return jsonData({ budget: data.budget, previousPeriods: data.previousPeriods });
    if (view === "policies") return jsonData({ policy: data.budget?.policy ?? null, previousPeriods: data.previousPeriods });
    return jsonData(data);
  });
}
export function budgetWrite<T extends object>(request: Request, schema: ZodType<T>, operation: string, id?: string, reservationId?: string) {
  const invalid = requireSameOrigin(request);
  if (invalid) return invalid;
  return ledgerReadRoute(async (client) => {
    const key = commandKey(request);
    if (!key) return apiError(422, "missing_idempotency_key", "Sertakan kunci permintaan yang valid.");
    if (reservationId && !z.uuid().safeParse(reservationId).success) return apiError(404, "not_found", "Reservasi tidak ditemukan.");
    const parsed = await readJson(request, schema);
    if ("response" in parsed) return parsed.response;
    return jsonData(await writeBudget(client, operation, key, { ...parsed.data, id, reservationId }),
      operation === "create" || operation === "reserve" ? 201 : 200);
  }, id);
}
