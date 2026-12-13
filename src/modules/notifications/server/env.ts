import { readEnv } from "@/lib/env";
import { p256Key,secretKey } from "./policy";

export function notificationEnv(source=process.env) {
  const base=readEnv(source);
  const serviceKey=source.SUPABASE_SERVICE_ROLE_KEY;
  return base&&serviceKey ? {...base,serviceKey} : null;
}
export function vapidEnv(source=process.env) {
  const publicKey=source.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey=source.VAPID_PRIVATE_KEY, subject=source.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject || !p256Key(publicKey) || !secretKey(privateKey)) return null;
  try {
    const url=new URL(subject);
    if (!(url.protocol==="mailto:" && /^mailto:[^@\s]+@[^@\s]+$/.test(subject)) &&
      !(url.protocol==="https:" && url.hostname.includes(".") && !url.username && !url.password && !url.hash)) return null;
    return {publicKey,privateKey,subject};
  } catch { return null; }
}
