import { requireAccount } from "@/modules/account/auth/session";
import { ownerNotice } from "@/modules/notifications/server/data";
import { NotificationCenter,NotificationSettings } from "@/modules/notifications/client/center";
import type { Notice,Preferences } from "@/modules/notifications/contracts";

export const metadata = { title: "Notifications" };
export default async function Notifications({searchParams}:{searchParams:Promise<{view?:string}>}) {
  const {client}=await requireAccount();
  const preferences=await ownerNotice<Preferences>(client,"preferences");
  if((await searchParams).view==="settings")return <NotificationSettings initial={preferences}/>;
  const rows=await ownerNotice<Notice[]>(client,"list");
  const last=rows[19];
  return <NotificationCenter timezone={preferences.timezone} initial={{items:rows.slice(0,20),
    next:rows.length>20&&last?{before:last.createdAt,beforeId:last.id}:null}}/>;
}
