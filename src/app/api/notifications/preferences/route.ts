import { jsonData,readJson } from "@/lib/http";
import { settings } from "@/modules/notifications/contracts";
import { ownerNotice } from "@/modules/notifications/server/data";
import { noticeRoute } from "@/modules/notifications/server/http";

export async function GET() {return noticeRoute(async client=>jsonData(await ownerNotice(client,"preferences")));}
export async function PATCH(request:Request) {
  return noticeRoute(async client=>{
    const body=await readJson(request,settings);
    if("response" in body)return body.response;
    return jsonData(await ownerNotice(client,"configure",body.data));
  },request);
}
