import { z } from "zod";
import { apiError,jsonData } from "@/lib/http";
import { noticeText,type Notice } from "@/modules/notifications/contracts";
import { currentDevice,noticeRoute } from "@/modules/notifications/server/http";
import { ownerNotice } from "@/modules/notifications/server/data";
import { formatIdr } from "@/modules/account/settings/format";

export async function GET(request:Request) {
  return noticeRoute(async client=>{
    const id=new URL(request.url).searchParams.get("id");
    const deviceId=await currentDevice();
    if(!z.uuid().safeParse(id).success||!deviceId)return apiError(404,"not_found","Catatan tidak tersedia.");
    const data=await ownerNotice<Notice&{detailIdr:string|null;unread:number}>(client,"preview",{id,deviceId});
    const amount=data.detailIdr && /^\d{1,25}$/.test(data.detailIdr) ? formatIdr(data.detailIdr) : null;
    return jsonData({text:amount?`${noticeText(data,true)} ${amount}`:noticeText(data),unread:data.unread});
  });
}
