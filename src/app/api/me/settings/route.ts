import { readJson, requireSameOrigin } from "@/lib/http";
import { getSession, sessionError } from "@/modules/account/auth/session";
import { settingsPatchSchema } from "@/modules/account/settings/schema";
import { settingsResponse } from "@/modules/account/settings/response";

export async function PATCH(request: Request) {
  const rejected = requireSameOrigin(request);
  if (rejected) return rejected;
  const session = await getSession();
  if (session.status !== "active") return sessionError(session.status);

  const payload = await readJson(request, settingsPatchSchema);
  if ("response" in payload) return payload.response;
  const { data, error } = await session.client.rpc("save_my_settings", { changes: payload.data });
  return settingsResponse(data, error, payload.data.theme !== undefined);
}
