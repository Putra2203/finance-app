import { z } from "zod";
import type { AccountClient } from "@/lib/supabase/server";
import {
  categoryView, cursorSchema, reconciliationView, totalsView, transactionView, walletListView, walletView,
  type Filters,
} from "./contracts";

const views = {
  wallets: walletListView,
  wallet: walletView,
  categories: z.array(categoryView),
  transactions: z.array(transactionView),
  transaction: transactionView,
  reconciliations: z.array(reconciliationView),
  summary: totalsView,
};

export class LedgerError extends Error {
  constructor(readonly code: string) {
    super("Ledger request failed");
  }
}

export function translateLedgerError(error: { code: string; message: string }) {
  if (error.code === "42501") return new LedgerError("forbidden");
  if (error.code === "P0002") return new LedgerError("not_found");
  if (error.code === "23505") return new LedgerError("duplicate_name");
  if (error.code === "P0001") return new LedgerError(error.message);
  if (/^22/.test(error.code) || ["23502", "23503", "23514"].includes(error.code)) {
    return new LedgerError(error.message === "future_instant" ? "future_instant" : "invalid_input");
  }
  return new LedgerError("unavailable");
}

export async function readLedger<K extends keyof typeof views>(
  client: AccountClient, view: K, parameters: Record<string, unknown> = {},
): Promise<z.infer<(typeof views)[K]>> {
  const { data, error } = await client.rpc("ledger_read", { view_name: view, parameters });
  if (error) throw translateLedgerError(error);
  const validated = views[view].safeParse(data);
  if (!validated.success) throw new LedgerError("unavailable");
  return validated.data as z.infer<(typeof views)[K]>;
}

export async function listTransactions(client: AccountClient, filters: Filters) {
  let cursorAt: string | undefined;
  let cursorId: string | undefined;
  if (filters.cursor) {
    try {
      [cursorAt, cursorId] = cursorSchema.parse(JSON.parse(Buffer.from(filters.cursor, "base64url").toString("utf8")));
    } catch {
      throw new LedgerError("invalid_input");
    }
  }

  const pageSize = 25;
  const { cursor, ...query } = filters;
  void cursor;
  const page = await readLedger(client, "transactions", { ...query, limit: pageSize, cursorAt, cursorId });
  const items = page.slice(0, pageSize);
  const last = items.at(-1);
  return {
    items,
    nextCursor: page.length > pageSize && last
      ? Buffer.from(JSON.stringify([last.effectiveAt, last.id])).toString("base64url")
      : undefined,
  };
}

// Future dashboard consumers can read one exact snapshot with a bounded flow period.
export function ledgerSummary(client: AccountClient, bounds: { asOf?: string; fromAt?: string } = {}) {
  return readLedger(client, "summary", bounds);
}
