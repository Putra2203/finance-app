import {funding} from "@/modules/goals/contracts";
import {writeGoal} from "@/modules/goals/http";

export async function POST(request: Request, context: RouteContext<"/api/goals/[id]/contributions">) {
  const {id}=await context.params;
  return writeGoal(request,funding,({action,...data})=>({operation:action,payload:{...data,id}}),id);
}
