import { budgetWrite } from "@/modules/budget/http";
import { reservationInput } from "@/modules/budget/contracts";
export async function POST(request: Request, context: RouteContext<"/api/budgets/[id]/reservations">) {
  return budgetWrite(request, reservationInput, "reserve", (await context.params).id);
}
