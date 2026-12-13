import { createClient } from "@supabase/supabase-js";
import type { AccountClient } from "@/lib/supabase/server";
import type { GmailEnv } from "./env";

export class GmailDbError extends Error {
  constructor(readonly code: string) { super(code); }
}

const known = new Set(["invalid_state", "mailbox_changed", "connection_busy", "not_found", "invalid_match", "already_resolved",
  "invalid_config", "stale_lease", "not_connected", "opening_cutoff", "wallet_archived", "invalid_wallet", "invalid_category",
  "future_instant", "forbidden"]);

export async function ownerRpc<T>(client: AccountClient, operation: string, payload: object = {}) {
  const { data, error } = await client.rpc("gmail_owner", { operation, payload });
  if (error) throw new GmailDbError(known.has(error.message) ? error.message : error.code === "22023" ? "invalid_input" : "unavailable");
  return data as T;
}

export function workerRpc(env: Pick<GmailEnv, "supabaseUrl" | "serviceKey">) {
  const client = createClient(env.supabaseUrl, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (url, init) => fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(4000) }) },
  });
  return async function call<T>(operation: string, ownerId: string | null, payload: object = {}) {
    const { data, error } = await client.rpc("gmail_worker", { operation, owner_id: ownerId, payload });
    if (error) throw new GmailDbError(known.has(error.message) ? error.message : "unavailable");
    return data as T;
  };
}
export type WorkerRpc = ReturnType<typeof workerRpc>;
