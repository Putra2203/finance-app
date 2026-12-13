import {projectionInput} from "@/modules/goals/contracts";
import {writeGoal} from "@/modules/goals/http";

export async function PATCH(request: Request) {
  return writeGoal(request,projectionInput,payload=>({operation:"projection",payload}));
}
