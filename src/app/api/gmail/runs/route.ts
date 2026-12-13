import { jsonData } from "@/lib/http";
import { ownerRoute } from "@/modules/gmail/http";
import { ownerRpc } from "@/modules/gmail/server";

export async function GET() {
  return ownerRoute(async client => jsonData(await ownerRpc(client, "runs")));
}
