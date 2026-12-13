import { z } from "zod";
import { apiError,jsonData,readJson } from "@/lib/http";
import { ownerNotice } from "@/modules/notifications/server/data";
import { noticeRoute } from "@/modules/notifications/server/http";

export async function PATCH(request:Request,context:RouteContext<"/api/notifications/[id]">) {
  return noticeRoute(async client=>{
    const {id}=await context.params;
    if(!z.uuid().safeParse(id).success)return apiError(404,"not_found","Catatan tidak tersedia.");
    const body=await readJson(request,z.strictObject({action:z.enum(["read","unread","archive"])}));
    if("response" in body)return body.response;
    return jsonData(await ownerNotice(client,body.data.action,{id}));
  },request);
}
