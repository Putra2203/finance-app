import type { ZodType } from "zod";
import { commandKey, ledgerReadRoute } from "@/modules/ledger/domain/http";
import { translateLedgerError } from "@/modules/ledger/domain/views";
import { apiError, jsonData, readJson, requireSameOrigin } from "@/lib/http";

export async function writeGoal<T>(request: Request, schema: ZodType<T>, command: (data: T) => {operation:string;payload:object}, id?:string) {
  const rejected = requireSameOrigin(request);
  if (rejected) return rejected;
  return ledgerReadRoute(async client => {
    const key=commandKey(request);
    if (!key) return apiError(422,"missing_idempotency_key","Sertakan kunci permintaan yang valid.");
    const body=await readJson(request,schema);
    if ("response" in body) return body.response;
    const {operation,payload}=command(body.data);
    const {data,error}=await client.rpc("goal_command",{operation,command_key:key,payload});
    if (error) throw translateLedgerError(error);
    return jsonData(data,operation==="create"?201:200);
  },id);
}
