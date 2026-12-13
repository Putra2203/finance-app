import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/modules/account/auth/session";
import { LedgerError } from "@/modules/ledger/domain/views";
import { ownerNotice } from "@/modules/notifications/server/data";
import { notificationDestination } from "@/modules/notifications/server/policy";
import { OpenNotification } from "@/modules/notifications/client/open";
import type { Notice } from "@/modules/notifications/contracts";

export default async function Open({params}:PageProps<"/notifications/open/[id]">) {
  const {client}=await requireAccount();
  const {id}=await params;
  if(!z.uuid().safeParse(id).success)redirect("/notifications");
  const record=await ownerNotice<Notice&{subjectId:string|null}>(client,"item",{id}).catch((error:unknown)=>{
    if (error instanceof LedgerError&&error.code==="not_found")redirect("/notifications");
    throw error;
  });
  return <OpenNotification id={id} destination={notificationDestination(record.kind,record.subjectId)}/>;
}
