import { z } from "zod";
import { transactionCreate, uuid } from "@/modules/ledger/domain/contracts";

export const providers = ["BCA", "SHOPEEPAY"] as const;
export type Provider = typeof providers[number];
export const providerName: Record<Provider, string> = { BCA: "BCA", SHOPEEPAY: "ShopeePay" };

export const providerConfig = z.strictObject({
  enabled: z.boolean(),
  walletId: uuid.optional(),
  sender: z.string().max(160).regex(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/).transform(value => value.toLowerCase()).optional(),
  subject: z.string().regex(/^[\p{L}\p{N} .&/_-]{2,80}$/u).optional(),
}).refine(value => !value.enabled || (Boolean(value.sender) && Boolean(value.subject)), "Isi pengirim dan bagian subjek untuk mengaktifkan penyedia.");

export const syncConfig = z.strictObject({
  importStart: z.iso.date().refine(value => value >= "2004-01-01").optional(),
  intervalMinutes: z.number().int().min(5).max(1440),
  matchMinutes: z.number().int().min(1).max(1440),
  providers: z.partialRecord(z.enum(providers), providerConfig),
});
export type SyncConfig = z.infer<typeof syncConfig>;
export type ProviderConfig = z.infer<typeof providerConfig>;
export type Bundle = z.infer<typeof transactionCreate>;

const peerId = uuid.optional();
export const resolution = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("confirm"), bundle: transactionCreate, peerId }),
  z.strictObject({ action: z.literal("link"), transactionId: uuid, peerId }),
  z.strictObject({ action: z.enum(["ignore", "reject"]), reason: z.enum(["irrelevant", "invalid", "already_handled"]) }),
  z.strictObject({ action: z.literal("retry") }),
]);

export const triggerInput = z.strictObject({ trigger: z.enum(["manual", "app_open"]) });
export type Trigger = z.infer<typeof triggerInput>["trigger"] | "cron";

export type Health = {
  state: "disconnected" | "connected" | "expired" | "disconnecting";
  email: string | null;
  config: SyncConfig;
  lastSuccessAt: string | null;
  nextDueAt: string | null;
  running: boolean;
  failures: number;
  phase: string | null;
  gapFrom: string | null;
  tokenExpiresAt: string | null;
  counts: { imported: number; duplicates: number; review: number; parseFailures: number };
};
export type Run = {
  id: string; startedAt: string; finishedAt: string | null; trigger: Trigger;
  outcome: string; reason: string | null; processed: number; imported: number;
  duplicates: number; review: number; parseFailures: number;
};
export type ReviewItem = {
  id: string; provider: Provider; version: string; status: "review" | "retry";
  reason: string | null; createdAt: string; transactionId: string | null;
  details: {
    receivedAt?: string; effectiveAt?: string; amountIdr?: string; feeIdr?: string;
    reportedLocalTime?: string; reportedTotalIdr?: string;
    walletId?: string; classification?: string; counterparty?: string; reference?: string;
  };
};
