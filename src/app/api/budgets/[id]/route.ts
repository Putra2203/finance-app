import { budgetWrite } from "@/modules/budget/http";
import { policyInput } from "@/modules/budget/contracts";
export async function PATCH(request: Request, context: RouteContext<"/api/budgets/[id]">) {
  return budgetWrite(request, policyInput, "update", (await context.params).id);
}
