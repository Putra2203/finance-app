import { budgetRead } from "@/modules/budget/http";
export const GET = (request: Request) => budgetRead(request, "dashboard");
