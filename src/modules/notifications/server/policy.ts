import { z } from "zod";
import type { Kind } from "../contracts";

export function approvedEndpoint(raw: string) {
  try {
    if (raw.length>1500 || /[\s\\]/.test(raw)) return null;
    const url=new URL(raw);
    if (url.protocol!=="https:" || url.port || url.username || url.password || url.hash || url.pathname==="/" || url.hostname.endsWith(".")) return null;
    return url.hostname==="fcm.googleapis.com" || url.hostname==="updates.push.services.mozilla.com"
      || /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+push\.apple\.com$/.test(url.hostname) ? url : null;
  } catch { return null; }
}
function bytes(value:string,length:number) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const key=Buffer.from(value,"base64url");
  return key.length===length && key.toString("base64url")===value ? key : null;
}
export const p256Key = (value:string) => bytes(value,65)?.[0]===4;
export const secretKey = (value:string) => bytes(value,32)!==null;
export const pushInput = z.strictObject({
  endpoint:z.string().refine(value=>Boolean(approvedEndpoint(value))),
  p256dh:z.string().refine(p256Key),auth:z.string().refine(value=>bytes(value,16)!==null),
});
export type PushInput = z.infer<typeof pushInput>;

export function notificationDestination(kind: Kind, subject: string|null) {
  const id=z.uuid().safeParse(subject).success ? subject : null;
  if (kind==="TRANSACTION_IMPORTED") return id ? `/activity/transactions/${id}` : "/activity";
  if (kind==="TRANSACTION_REVIEW_REQUIRED") return "/activity?tab=sync#review";
  if (kind==="SYNC_FAILED"||kind==="GMAIL_REAUTHORIZATION_REQUIRED") return "/activity?tab=sync";
  if (kind==="GOAL_MILESTONE_REACHED"||kind==="GOAL_COMPLETED"||kind==="EMERGENCY_FUND_COMPLETED")
    return id ? `/wealth/goals/${id}` : "/wealth?tab=goals";
  if (kind.includes("BUDGET")||kind==="LOW_SPENDABLE_BALANCE") return "/plan";
  return "/notifications";
}
export function retryDelay(attempt:number, after?:string|null, now=Date.now()) {
  const requested=after && /^\d+$/.test(after) ? Number(after) : after ? Math.ceil((Date.parse(after)-now)/1000) : 0;
  return Math.min(3600,Math.max(60*(2**Math.max(0,Math.min(attempt-1,5))),Number.isFinite(requested)?requested:0));
}
