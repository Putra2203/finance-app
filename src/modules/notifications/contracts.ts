import { z } from "zod";

export const categories = ["transaction","budget","goal","sync","system"] as const;
export const kinds = [
  "TRANSACTION_IMPORTED","TRANSACTION_REVIEW_REQUIRED","DAILY_BUDGET_EXCEEDED","CATEGORY_BUDGET_THRESHOLD",
  "MONTHLY_BUDGET_THRESHOLD","MONTHLY_BUDGET_EXCEEDED","LOW_SPENDABLE_BALANCE","GOAL_MILESTONE_REACHED",
  "GOAL_COMPLETED","EMERGENCY_FUND_COMPLETED","SYNC_FAILED","GMAIL_REAUTHORIZATION_REQUIRED",
] as const;
export type Kind = typeof kinds[number];
export type Category = typeof categories[number];
export const labels: Record<Category,string> = {
  transaction:"Transaksi",budget:"Anggaran",goal:"Tujuan",sync:"Sinkronisasi",system:"Sistem",
};
export const copy: Record<Kind,string> = {
  TRANSACTION_IMPORTED:"Transaksi baru telah diimpor.",
  TRANSACTION_REVIEW_REQUIRED:"Ada transaksi yang perlu ditinjau.",
  DAILY_BUDGET_EXCEEDED:"Pengeluaran harian perlu diperiksa.",
  CATEGORY_BUDGET_THRESHOLD:"Salah satu kategori mencapai ambang anggaran.",
  MONTHLY_BUDGET_THRESHOLD:"Anggaran periode mencapai ambang peringatan.",
  MONTHLY_BUDGET_EXCEEDED:"Batas anggaran periode terlampaui.",
  LOW_SPENDABLE_BALANCE:"Dana belanja tersedia rendah.",
  GOAL_MILESTONE_REACHED:"Salah satu tonggak tujuan tercapai.",
  GOAL_COMPLETED:"Salah satu tujuan keuangan tercapai.",
  EMERGENCY_FUND_COMPLETED:"Target dana darurat tercapai.",
  SYNC_FAILED:"Sinkronisasi Gmail perlu diperiksa.",
  GMAIL_REAUTHORIZATION_REQUIRED:"Sambungkan ulang Gmail untuk melanjutkan sinkronisasi.",
};
export const settings = z.strictObject({
  enabled:z.boolean(), detailed:z.boolean(),
  categories:z.record(z.enum(categories),z.boolean()),
  quietStart:z.number().int().min(0).max(1439).nullable(),
  quietEnd:z.number().int().min(0).max(1439).nullable(),
  timezone:z.string().max(80).refine(value=>{
    try { new Intl.DateTimeFormat("id-ID",{timeZone:value}); return true; } catch {return false;}
  }),
  cooldownMinutes:z.number().int().min(15).max(1440),
}).refine(value=>value.quietStart===null ? value.quietEnd===null : value.quietEnd!==null && value.quietStart!==value.quietEnd);
export type Preferences = z.infer<typeof settings>;
export type Notice = { id:string; kind:Kind; category:Category; createdAt:string; readAt:string|null; variant?: "salary"|"bonus"|null };
export type Device = { id:string; current:boolean|null; active:boolean; lastSeenAt:string; lastAcceptedAt:string|null };

export function noticeText(notice:Notice, detailed=false) {
  if(detailed&&notice.kind==="TRANSACTION_IMPORTED"){
    if(notice.variant==="salary")return "Pemasukan gaji telah diimpor.";
    if(notice.variant==="bonus")return "Pemasukan bonus telah diimpor.";
  }
  return copy[notice.kind];
}
