import { createClient } from "@supabase/supabase-js";
import type { AccountClient } from "@/lib/supabase/server";
import { translateLedgerError } from "@/modules/ledger/domain/views";
import type { notificationEnv } from "./env";

export async function ownerNotice<T>(client:AccountClient,operation:string,payload:object={}) {
  const {data,error}=await client.rpc("notification_owner",{operation,payload});
  if (error) throw translateLedgerError(error);
  return data as T;
}
export function notificationWorker(config:NonNullable<ReturnType<typeof notificationEnv>>) {
  const client=createClient(config.supabaseUrl,config.serviceKey,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:(url,init)=>fetch(url,{...init,cache:"no-store",signal:AbortSignal.timeout(4000)})},
  });
  return async function run<T>(operation:string,payload:object={}) {
    const {data,error}=await client.rpc("notification_worker",{operation,payload});
    if(error)throw translateLedgerError(error);
    return data as T;
  };
}
export type Worker=ReturnType<typeof notificationWorker>;
