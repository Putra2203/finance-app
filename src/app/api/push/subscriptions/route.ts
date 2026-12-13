import { apiError,jsonData,readJson } from "@/lib/http";
import { z } from "zod";
import { currentDevice,noticeRoute,setDevice } from "@/modules/notifications/server/http";
import { ownerNotice } from "@/modules/notifications/server/data";
import { pushInput } from "@/modules/notifications/server/policy";
import { vapidEnv } from "@/modules/notifications/server/env";

const registration=z.strictObject({subscription:pushInput, action:z.enum(["subscribe","reconcile"])});
export async function GET() {
  return noticeRoute(async client=>jsonData({devices:await ownerNotice(client,"devices",{deviceId:await currentDevice()}),
    publicKey:vapidEnv()?.publicKey??null}));
}
export async function POST(request:Request) {
  return noticeRoute(async client=>{
    if(!vapidEnv())return apiError(503,"push_disabled","Web Push belum dikonfigurasi.");
    const body=await readJson(request,registration);
    if("response" in body)return body.response;
    const existing=await currentDevice();
    if(!existing&&body.data.action==="reconcile")return apiError(404,"not_found","Perangkat belum didaftarkan.");
    const deviceId=existing??crypto.randomUUID();
    const result=await ownerNotice(client,body.data.action,{...body.data.subscription,deviceId});
    const response=jsonData(result);
    setDevice(response,deviceId);
    return response;
  },request);
}
