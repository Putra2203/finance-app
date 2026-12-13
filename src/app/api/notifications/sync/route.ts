import { jsonData } from "@/lib/http";
import { noticeRoute } from "@/modules/notifications/server/http";
import { notificationEnv } from "@/modules/notifications/server/env";
import { notificationWorker,ownerNotice } from "@/modules/notifications/server/data";
import { scanBudget } from "@/modules/notifications/server/dispatch";

export async function POST(request:Request) {
  return noticeRoute(async (client,owner)=>{
    const config=notificationEnv();
    if(config)await scanBudget(notificationWorker(config),owner);
    return jsonData(await ownerNotice(client,"count"));
  },request);
}
