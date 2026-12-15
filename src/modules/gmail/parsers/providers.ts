import { z } from "zod";
import { transactionCreate } from "@/modules/ledger/domain/contracts";
import { providers, type Provider, type SyncConfig } from "../contracts";
import { hash } from "../oauth/crypto";
import { bcaAdapter } from "./bca";

export const messageId = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const safeText = (max: number) => z.string().trim().min(1).max(max).refine(value => !/[\p{Cc}\p{Cf}]/u.test(value));

const partSchema = z.object({
  mimeType: z.string().optional(),
  filename: z.string().optional(),
  headers: z.array(z.object({ name: z.string(), value: z.string() })).max(150).optional(),
  body: z.object({ data: z.string().optional() }).optional(),
  parts: z.array(z.unknown()).max(40).optional(),
});

export const messageSchema = z.object({
  id: messageId,
  internalDate: z.string().regex(/^\d{1,15}$/),
  labelIds: z.array(z.string()).optional(),
  payload: partSchema,
});
export type Message = z.infer<typeof messageSchema>;

const positive = z.string().refine(value => /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n);
const eventSchema = z.strictObject({
  classification: z.enum(["incoming_transfer", "outgoing_transfer", "merchant_payment", "wallet_payment", "top_up",
    "internal_transfer", "fee", "refund", "unknown"]),
  direction: z.enum(["IN", "OUT"]),
  currency: z.string().length(3),
  amountIdr: positive,
  feeIdr: positive.optional(),
  effectiveAt: z.iso.datetime({ offset: true }).optional(),
  reportedLocalTime: z.iso.datetime({ local: true }).refine(value => !value.endsWith("Z")).optional(),
  reportedTotalIdr: positive.optional(),
  counterparty: safeText(100).optional(),
  categoryName: safeText(60).optional(),
  reference: safeText(128).optional(),
  strongReference: safeText(128).optional(),
  transferRef: safeText(128).optional(),
  // A reference is authoritative only for the exact event scope proven by a verified format.
  authoritativeReference: z.boolean().optional(),
  confidence: z.enum(["high", "review"]),
}).refine(event => Boolean(event.effectiveAt ?? event.reportedLocalTime));
export type ProviderEvent = z.infer<typeof eventSchema>;
export type Adapter = {
  version: string;
  verified: boolean;
  requiresBody: boolean;
  acceptsHtml?: boolean;
  parse: (plainText: string, message: Message, html?: string) => ProviderEvent | null;
  authentic: (message: Message) => boolean;
};
export type Adapters = Record<Provider, Adapter>;

function unverified(version: string): Adapter {
  return { version, verified: false, requiresBody: false, parse: () => null, authentic: () => false };
}

export const liveAdapters: Adapters = {
  BCA: bcaAdapter,
  SHOPEEPAY: unverified("shopeepay-unverified"),
};

export function headers(message: Message, name: string) {
  return (message.payload.headers ?? []).filter(h => h.name.toLowerCase() === name).map(h => h.value);
}

export function identify(message: Message, config: SyncConfig): Provider | null {
  const from = headers(message, "from");
  const subject = headers(message, "subject");
  if (from.length !== 1 || subject.length !== 1 || message.labelIds?.some(label => label === "SPAM" || label === "TRASH")) return null;
  const address = /^(?:[^<>\r\n]*<([^<>\s]+)>|([^<>\s]+))$/.exec(from[0].trim());
  const sender = (address?.[1] ?? address?.[2])?.toLowerCase();
  const matches = providers.filter(provider => {
    const settings = config.providers[provider];
    return settings?.enabled && settings.sender === sender && settings.subject
      && subject[0].normalize("NFC").toLowerCase().includes(settings.subject.normalize("NFC").toLowerCase());
  });
  return matches.length === 1 ? matches[0] : null;
}

function mimeTexts(message: Message, mimeType: "text/plain" | "text/html") {
  let count = 0;
  let bytes = 0;
  const texts: string[] = [];
  function visit(raw: unknown, depth: number) {
    if (++count > 70 || depth > 8) return;
    const parsed = partSchema.safeParse(raw);
    if (!parsed.success) return;
    const part = parsed.data;
    if (part.filename || part.mimeType?.toLowerCase() === "message/rfc822" || part.headers?.some(h => h.name.toLowerCase() === "content-disposition" && /^attachment\b/i.test(h.value.trim()))) return;
    for (const child of part.parts ?? []) visit(child, depth + 1);
    if (part.mimeType?.toLowerCase() !== mimeType || !part.body?.data
      || !/^[A-Za-z0-9_-]+={0,2}$/.test(part.body.data)) return;
    const value = Buffer.from(part.body.data, "base64url");
    bytes += value.length;
    if (bytes > 48_000) return;
    texts.push(new TextDecoder("utf-8", { fatal: true }).decode(value).replace(/\r\n?/g, "\n").normalize("NFC"));
  }
  visit(message.payload, 0);
  return bytes > 48_000 || count > 70 ? null : texts;
}

export function plainText(message: Message) {
  return mimeTexts(message, "text/plain")?.join("\n").trim() ?? "";
}

export function normalizedSource(
  provider: Provider,
  message: Message,
  providerConfig: SyncConfig["providers"][Provider],
  adapter: Adapter,
  options: { allProviders?: SyncConfig["providers"]; autoPost?: boolean } = {},
) {
  const autoPost = options.autoPost ?? true;
  const receivedAt = new Date(Number(message.internalDate)).toISOString();
  const base = { provider, messageId: message.id, version: adapter.version };
  const basic = { receivedAt, walletId: providerConfig?.walletId };
  let event: ReturnType<typeof eventSchema.safeParse>;
  try {
    const html = adapter.acceptsHtml ? mimeTexts(message, "text/html") : [];
    // A recognized HTML adapter consumes one unambiguous body part.
    const extracted = html && html.length <= 1
      ? adapter.parse(adapter.requiresBody && !html.length ? plainText(message) : "", message, html[0])
      : null;
    if (!extracted) return { ...base, reason: "unsupported_format", details: basic };
    event = eventSchema.safeParse(extracted);
  } catch {
    return { ...base, reason: "parser_failure", details: basic };
  }
  if (!event.success) {
    const reason = event.error.issues.some(issue => ["amountIdr", "feeIdr"].includes(String(issue.path[0]))) ? "invalid_amount" : "parser_failure";
    return { ...base, reason, details: basic };
  }

  const data = event.data;
  if (data.currency !== "IDR") return { ...base, reason: "invalid_currency", details: basic };
  const effectiveAt = data.effectiveAt ? new Date(data.effectiveAt).toISOString() : undefined;
  const authenticVerified = Boolean(effectiveAt && adapter.verified && adapter.authentic(message) && data.confidence === "high");
  const verified = authenticVerified && autoPost;
  const { amountIdr, direction, classification, feeIdr, counterparty, reference } = data;

  // Single-email BCA -> ShopeePay VA top-up can auto-post directly as TRANSFER (+ FEE)
  // when both BCA and ShopeePay wallets are mapped to distinct wallets.
  const shopeeWalletId = options.allProviders?.SHOPEEPAY?.walletId;
  const directTopUpTransfer = Boolean(
    classification === "top_up"
    && provider === "BCA"
    && direction === "OUT"
    && counterparty === "ShopeePay"
    && basic.walletId
    && shopeeWalletId
    && shopeeWalletId !== basic.walletId
    && effectiveAt,
  );

  const transfer = !directTopUpTransfer && ["top_up", "internal_transfer"].includes(classification);
  const type = ((classification === "merchant_payment" || classification === "wallet_payment") && direction === "OUT") ? "EXPENSE"
    : classification === "fee" && direction === "OUT" ? "FEE" : classification === "refund" && direction === "IN" ? "REFUND" : null;
  // Generic incoming and outgoing transfers require the owner's accounting decision.
  const bundle = directTopUpTransfer && basic.walletId && shopeeWalletId && effectiveAt
    ? transactionCreate.safeParse({
        transaction: {
          walletId: basic.walletId,
          toWalletId: shopeeWalletId,
          amountIdr,
          effectiveAt,
          description: "Top up ShopeePay",
          type: "TRANSFER",
        },
        ...(feeIdr ? { fee: { amountIdr: feeIdr } } : {}),
      })
    : type && basic.walletId && effectiveAt
      ? transactionCreate.safeParse({
          transaction: {
            walletId: basic.walletId,
            amountIdr,
            effectiveAt,
            description: counterparty ?? "",
            type,
          },
        })
      : null;

  const fingerprint = hash(JSON.stringify([basic.walletId, effectiveAt ?? data.reportedLocalTime, amountIdr, direction, classification, counterparty ?? null, feeIdr ?? null]));
  const rawStrongRef = data.strongReference ?? reference;
  const strongKey = authenticVerified && rawStrongRef && basic.walletId && data.authoritativeReference
    ? hash(JSON.stringify([basic.walletId, direction, classification, rawStrongRef])) : undefined;
  const reason = !adapter.verified ? "unverified_format"
    : !authenticVerified ? "uncertain_provenance"
    : !autoPost ? "auto_post_disabled"
    : !basic.walletId ? "wallet_mapping"
    : !transfer && !directTopUpTransfer && feeIdr ? "uncertain_fee"
    : !transfer && !bundle?.success ? "uncertain_classification" : null;
  return { ...base, reason, strongKey, fingerprint, details: { ...basic, effectiveAt, amountIdr, feeIdr, direction, classification, counterparty,
    reportedLocalTime: data.reportedLocalTime, reportedTotalIdr: data.reportedTotalIdr, reference, categoryName: verified ? data.categoryName : undefined, transferRef: transfer && verified && data.transferRef ? hash(data.transferRef) : undefined, transfer, verified,
    bundle: bundle?.success ? bundle.data : undefined } };
}
