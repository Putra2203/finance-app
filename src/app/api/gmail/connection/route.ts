import { readEnv } from "@/lib/env";
import { getSession } from "@/modules/account/auth/session";
import { gmailEnv } from "@/modules/gmail/env";
import { jsonData, readJson } from "@/lib/http";
import { syncConfig } from "@/modules/gmail/contracts";
import { ownerRoute, unavailableGmail } from "@/modules/gmail/http";
import { disconnect } from "@/modules/gmail/oauth/connection";
import { ownerRpc, workerRpc } from "@/modules/gmail/server";

export async function PATCH(request: Request) {
  return ownerRoute(async client => {
    const input = await readJson(request, syncConfig);
    if ("response" in input) return input.response;
    return jsonData(await ownerRpc(client, "config", input.data));
  }, request);
}

export async function DELETE(request: Request) {
  return ownerRoute(async () => {
    const session = await getSession();
    const base = readEnv();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (session.status !== "active" || !base || !serviceKey) return unavailableGmail();
    return jsonData(await disconnect(workerRpc({ ...base, serviceKey }), gmailEnv(process.env, true), session.account.profile.id));
  }, request);
}
