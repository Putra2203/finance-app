import {requireAccount} from "@/modules/account/auth/session";
import {readWealth} from "@/modules/goals/server";
import {WealthPane,type WealthTab} from "@/modules/goals/wealth";

export const metadata = { title: "Wealth" };

export default async function WealthPage({searchParams}: {searchParams:Promise<{tab?:string}>}) {
  const {account,client}=await requireAccount();
  const {tab}=await searchParams;
  const selected:WealthTab=tab==="goals"||tab==="portfolio"||tab==="projection"?tab:"overview";
  return <WealthPane data={await readWealth(client)} tab={selected} settings={account.settings}/>;
}
