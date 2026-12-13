import { budgetRead, budgetWrite } from "@/modules/budget/http";
import { policyInput } from "@/modules/budget/contracts";
export const GET = (request: Request) => budgetRead(request, "policies");
export const POST = (request: Request) => budgetWrite(request, policyInput, "create");
