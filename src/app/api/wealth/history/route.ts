import {z} from "zod";
import {apiError,jsonData} from "@/lib/http";
import {ledgerReadRoute} from "@/modules/ledger/domain/http";
import {readWealth} from "@/modules/goals/server";

export async function GET(request: Request) {
  return ledgerReadRoute(async client=>{
    const date=z.iso.date();
    const query=z.strictObject({from:date.optional(),to:date.optional()}).safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success || (query.data.from && query.data.to && query.data.from>query.data.to))
      return apiError(422,"invalid_input","Periksa rentang tanggal.");
    const {from,to}=query.data;
    const {periods,goals}=await readWealth(client,{on:to});
    return jsonData({periods:periods.filter(p=>!from||p.on>=from),goals});
  });
}
