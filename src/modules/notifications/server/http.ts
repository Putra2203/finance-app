import { cookies } from "next/headers";
import { z } from "zod";
import { apiError, jsonData, requireSameOrigin } from "@/lib/http";
import { getSession, sessionError } from "@/modules/account/auth/session";
import type { AccountClient } from "@/lib/supabase/server";
import { LedgerError } from "@/modules/ledger/domain/views";
import { ownerNotice } from "./data";
import { readEnv } from "@/lib/env";

export const deviceCookie="compound_push_device";
export async function currentDevice() {
  const value=(await cookies()).get(deviceCookie)?.value;
  return z.uuid().safeParse(value).success ? value : undefined;
}
export function setDevice(response:ReturnType<typeof jsonData>,deviceId:string) {
  response.cookies.set(deviceCookie,deviceId,{httpOnly:true,secure:readEnv()?.secureCookies,sameSite:"strict",path:"/",maxAge:60*60*24*365});
}

export async function noticeRoute(run:(client:AccountClient,owner:string)=>Promise<Response>, request?:Request) {
  if(request){
    const reject=requireSameOrigin(request); if(reject)return reject;
  }
  const session=await getSession();
  if(session.status!=="active")return sessionError(session.status);
  try { return await run(session.client,session.account.profile.id); }
  catch(error){
    const code=error instanceof LedgerError?error.code:"unavailable";
    if(code==="forbidden")return apiError(403,code,"Akses tidak diizinkan.");
    if(code==="not_found")return apiError(404,code,"Catatan tidak tersedia.");
    if(["subscription_conflict","device_limit"].includes(code))return apiError(409,code,"Periksa daftar perangkat sebelum mendaftar lagi.");
    if(code==="invalid_input")return apiError(422,code,"Periksa pengaturan notifikasi.");
    return apiError(503,"unavailable","Layanan notifikasi belum tersedia.");
  }
}
export async function unbindNotificationDevice(client:AccountClient) {
  const deviceId=await currentDevice();
  if(deviceId)await ownerNotice(client,"unbind_device",{deviceId});
}
