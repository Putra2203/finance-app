import { z } from "zod";
import { apiError,jsonData } from "@/lib/http";
import { noticeRoute } from "@/modules/notifications/server/http";
import { ownerNotice } from "@/modules/notifications/server/data";

export async function DELETE(request:Request,context:RouteContext<"/api/push/subscriptions/[id]">) {
  return noticeRoute(async client=>{
    const {id}=await context.params;
    if(!z.uuid().safeParse(id).success)return apiError(404,"not_found","Perangkat tidak tersedia.");
    return jsonData(await ownerNotice(client,"remove",{id}));
  },request);
}
