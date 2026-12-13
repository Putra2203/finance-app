import { apiError, jsonData } from "@/lib/http";
import { gmailEnv } from "@/modules/gmail/env";
import { equal } from "@/modules/gmail/oauth/crypto";
import { workerRpc } from "@/modules/gmail/server";
import { runSync } from "@/modules/gmail/sync/runner";

export const maxDuration = 30;

export async function POST(request: Request) {
  const env = gmailEnv();
  if (!env || !equal(request.headers.get("authorization") ?? "", `Bearer ${env.cronSecret}`)) {
    return apiError(401, "unauthenticated", "Akses tidak diizinkan.");
  }
  if (!env.scheduled) return jsonData({ outcome: "disabled" });
  try {
    const result = await runSync(workerRpc(env), env, null, "cron");
    return jsonData({ outcome: result.outcome, imported: "imported" in result ? result.imported : undefined });
  } catch {
    return apiError(503, "unavailable", "Sinkronisasi belum tersedia.");
  }
}
