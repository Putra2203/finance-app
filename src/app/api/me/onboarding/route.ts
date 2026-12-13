import { z } from "zod";
import { ledgerCommand } from "@/modules/ledger/domain/commands";
import { openingsDraft } from "@/modules/ledger/domain/contracts";
import { commandKey, ledgerErrorResponse } from "@/modules/ledger/domain/http";
import { apiError, jsonData, readJson, requireSameOrigin } from "@/lib/http";
import { getSession, sessionError } from "@/modules/account/auth/session";
import { onboardingSchema } from "@/modules/account/settings/schema";
import { settingsResponse } from "@/modules/account/settings/response";

export async function POST(request: Request) {
  const rejected = requireSameOrigin(request);
  if (rejected) return rejected;
  const session = await getSession();
  if (session.status !== "active") return sessionError(session.status);

  const payload = await readJson(request, z.union([onboardingSchema, openingsDraft]));
  if ("response" in payload) return payload.response;
  if ("openingWallets" in payload.data) {
    const key = commandKey(request);
    if (!key) return apiError(422, "missing_idempotency_key", "Sertakan kunci permintaan yang valid.");
    try {
      return jsonData(await ledgerCommand(session.client, key, "wallet.openings", payload.data), 201);
    } catch (error) {
      return ledgerErrorResponse(error);
    }
  }
  const { changes, nextStep, complete } = payload.data;
  const { data, error } = await session.client.rpc("save_my_onboarding", {
    changes, next_step: nextStep, complete: complete ?? false,
  });
  return settingsResponse(data, error);
}
