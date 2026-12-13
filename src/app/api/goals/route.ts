import {z} from "zod";
import {jsonData} from "@/lib/http";
import {ledgerReadRoute} from "@/modules/ledger/domain/http";
import {goalDraft} from "@/modules/goals/contracts";
import {writeGoal} from "@/modules/goals/http";
import {readWealth} from "@/modules/goals/server";

export async function GET() {
  return ledgerReadRoute(async client => jsonData((await readWealth(client)).goals));
}
export async function POST(request: Request) {
  return writeGoal(request,z.strictObject({goal:goalDraft}),payload=>({operation:"create",payload}));
}
