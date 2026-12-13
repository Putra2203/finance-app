import type { AccountClient } from "@/lib/supabase/server";
import { translateLedgerError } from "@/modules/ledger/domain/views";
import type { Wealth } from "./contracts";

export async function readWealth(client: AccountClient, query?: {on?:string;id?:string;before?:string;beforeId?:string}) {
  const {data,error} = await client.rpc("wealth_snapshot", {
    requested_on:query?.on, goal_detail:query?.id, before_at:query?.before, before_id:query?.beforeId,
  });
  if (error) throw translateLedgerError(error);
  return data as Wealth;
}
