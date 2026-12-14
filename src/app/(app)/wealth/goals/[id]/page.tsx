import {notFound} from "next/navigation";
import {requireAccount} from "@/modules/account/auth/session";
import {uuid} from "@/modules/ledger/domain/contracts";
import {LedgerError} from "@/modules/ledger/domain/views";
import {readWealth} from "@/modules/goals/server";
import {WealthPane} from "@/modules/goals/wealth";

export const metadata = { title: "Goal detail" };

export default async function GoalPage({params}:PageProps<"/wealth/goals/[id]">) {
  const {account,client}=await requireAccount();
  const {id}=await params;
  if(!uuid.safeParse(id).success) notFound();
  const data=await readWealth(client,{id}).catch((error:unknown)=>{
    if(error instanceof LedgerError&&error.code==="not_found")notFound();
    throw error;
  });
  if(!data.goals[0])notFound();
  return <WealthPane data={data} tab="goals" settings={account.settings} goal={data.goals[0]}/>;
}
