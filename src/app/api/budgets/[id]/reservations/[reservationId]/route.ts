import { budgetWrite } from "@/modules/budget/http";
import { reservationUpdate } from "@/modules/budget/contracts";
export async function PATCH(request: Request, context: RouteContext<"/api/budgets/[id]/reservations/[reservationId]">) {
  const { id, reservationId } = await context.params;
  return budgetWrite(request, reservationUpdate, "reservation", id, reservationId);
}
