import { z } from "zod";
import { apiError,jsonData,readJson } from "@/lib/http";
import { categories,type Notice } from "@/modules/notifications/contracts";
import { ownerNotice } from "@/modules/notifications/server/data";
import { noticeRoute } from "@/modules/notifications/server/http";

const filters=z.object({category:z.enum(categories).optional(),unread:z.enum(["true","false"]).optional(),
  before:z.iso.datetime({offset:true}).optional(),beforeId:z.uuid().optional(),count:z.literal("true").optional(),
}).refine(v=>Boolean(v.before)===Boolean(v.beforeId));
export async function GET(request:Request) {
  return noticeRoute(async client=>{
    const q=filters.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if(!q.success)return apiError(422,"invalid_input","Filter tidak valid.");
    if(q.data.count)return jsonData(await ownerNotice(client,"count"));
    const rows=await ownerNotice<Notice[]>(client,"list",q.data);
    const last=rows[19];
    return jsonData({items:rows.slice(0,20),next:rows.length>20&&last?{before:last.createdAt,beforeId:last.id}:null});
  });
}
export async function PATCH(request:Request) {
  return noticeRoute(async client=>{
    const body=await readJson(request,z.strictObject({action:z.literal("read_all")}));
    if("response" in body)return body.response;
    return jsonData(await ownerNotice(client,"read_all"));
  },request);
}
