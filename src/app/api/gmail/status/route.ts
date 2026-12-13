import { jsonData } from "@/lib/http";
import type { Health } from "@/modules/gmail/contracts";
import { gmailEnv } from "@/modules/gmail/env";
import { ownerRoute } from "@/modules/gmail/http";
import { ownerRpc } from "@/modules/gmail/server";

export async function GET() {
  return ownerRoute(async client => {
    const env = gmailEnv();
    return jsonData({ ...(await ownerRpc<Health>(client, "status")), enabled: Boolean(env), scheduled: Boolean(env?.scheduled) });
  });
}
