import type { AccountClient } from "@/lib/supabase/server";
import { translateLedgerError } from "./views";

export const commandOperations = [
  "wallet.create", "wallet.update", "wallet.archive", "wallet.openings",
  "category.create", "category.update", "transaction.create", "transaction.correct", "transaction.reverse",
  "reconciliation.compare", "reconciliation.adjust",
] as const;
export type Operation = (typeof commandOperations)[number];

export async function ledgerCommand(client: AccountClient, commandKey: string, operation: Operation, payload: object) {
  const { data, error } = await client.rpc("ledger_command", { operation, command_key: commandKey, payload });
  if (error) throw translateLedgerError(error);
  return data as unknown;
}
