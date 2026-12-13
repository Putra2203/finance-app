import type { AccountClient } from "@/lib/supabase/server";
import { LedgerError, translateLedgerError } from "@/modules/ledger/domain/views";
import { summarize, type Snapshot } from "./summary";

export async function readBudget(client: AccountClient, on?: string) {
  const { data, error } = await client.rpc("budget_snapshot", on ? { requested_on: on } : {});
  if (error) throw translateLedgerError(error);
  if (!data || typeof data !== "object" || !Array.isArray(data.days)) throw new LedgerError("unavailable");
  return summarize(data as Snapshot);
}

export async function writeBudget(client: AccountClient, operation: string, key: string, payload: object) {
  const { data, error } = await client.rpc("budget_command", { operation, command_key: key, payload });
  if (error) throw translateLedgerError(error);
  return data;
}
