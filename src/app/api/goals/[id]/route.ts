import {z} from "zod";
import {apiError,jsonData} from "@/lib/http";
import {ledgerReadRoute} from "@/modules/ledger/domain/http";
import {goalUpdate} from "@/modules/goals/contracts";
import {writeGoal} from "@/modules/goals/http";
import {readWealth} from "@/modules/goals/server";

export async function GET(request: Request, context: RouteContext<"/api/goals/[id]">) {
  const {id}=await context.params;
  return ledgerReadRoute(async client=>{
    const q=new URL(request.url).searchParams;
    const before=q.get("before"), beforeId=q.get("beforeId");
    if ((before||beforeId) && (!z.iso.datetime({offset:true}).safeParse(before).success || !z.uuid().safeParse(beforeId).success))
      return apiError(422,"invalid_input","Halaman riwayat tidak valid.");
    const data=await readWealth(client,{id,before:before??undefined,beforeId:beforeId??undefined});
    const last=data.history.at(-1);
    return jsonData({goal:data.goals[0],history:data.history,next: data.history.length===25 && last ? {before:last.day,beforeId:last.id}:null});
  },id);
}
export async function PATCH(request: Request, context: RouteContext<"/api/goals/[id]">) {
  const {id}=await context.params;
  return writeGoal(request,goalUpdate,data=>({operation:"goal" in data?"edit":data.action,payload:{...data,id}}),id);
}
