import { jsonData, readJson } from "@/lib/http";
import { triggerInput } from "@/modules/gmail/contracts";
import { authorizedGmail } from "@/modules/gmail/http";
import { workerRpc } from "@/modules/gmail/server";
import { runSync } from "@/modules/gmail/sync/runner";

export const maxDuration = 30;

export async function POST(request: Request) {
  return authorizedGmail(request, async (env, owner) => {
    const input = await readJson(request, triggerInput);
    if ("response" in input) return input.response;
    return jsonData(await runSync(workerRpc(env), env, owner, input.data.trigger));
  });
}
