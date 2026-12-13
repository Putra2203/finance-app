import { createHash,timingSafeEqual } from "node:crypto";
import { apiError,jsonData } from "@/lib/http";
import { notificationEnv,vapidEnv } from "@/modules/notifications/server/env";
import { notificationWorker } from "@/modules/notifications/server/data";
import { dispatch,scanBudget,sendPush } from "@/modules/notifications/server/dispatch";

export const runtime="nodejs";
export const maxDuration=30;
const hash=(value:string)=>createHash("sha256").update(value).digest();

export async function POST(request:Request) {
  const secret=process.env.NOTIFICATION_DISPATCH_SECRET;
  if(!secret||secret.length<32||!timingSafeEqual(hash(request.headers.get("authorization")??""),hash(`Bearer ${secret}`)))
    return apiError(401,"unauthenticated","Akses tidak diizinkan.");
  const config=notificationEnv();
  if(!config)return apiError(503,"configuration","Layanan notifikasi belum dikonfigurasi.");
  const worker=notificationWorker(config);
  try {
    await scanBudget(worker);
    const vapid=vapidEnv();
    return jsonData(vapid?await dispatch(worker,(sub,id,signal)=>sendPush(sub,id,vapid,signal)):{claimed:0,accepted:0,failed:0});
  } catch {return apiError(503,"unavailable","Tugas notifikasi belum selesai.");}
}
