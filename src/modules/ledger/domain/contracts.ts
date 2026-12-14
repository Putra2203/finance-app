import { z } from "zod";
import type { Enums } from "@/lib/supabase/database.types";

export const walletTypes = ["BANK", "E_WALLET", "CASH", "SAVINGS", "INVESTMENT", "LIABILITY"] as const satisfies readonly Enums<"wallet_type">[];
export const transactionTypes = ["INCOME", "EXPENSE", "TRANSFER", "REFUND", "FEE", "ADJUSTMENT"] as const satisfies readonly Enums<"ledger_transaction_type">[];
export const categoryKinds = ["INCOME", "EXPENSE"] as const;

export const walletType = z.enum(walletTypes);
export const transactionType = z.enum(transactionTypes);
export const categoryKind = z.enum(categoryKinds);
export const uuid = z.uuid();

const maxPosting = 9_223_372_036_854_775_807n;
export const signedIdr = z.string().regex(/^(0|-?[1-9][0-9]{0,18})$/, "Enter a whole IDR amount.")
  .refine((value) => value.replace("-", "").length < 19
    || (/^-?[0-9]+$/.test(value) && BigInt(value) >= -maxPosting && BigInt(value) <= maxPosting),
  "Amount exceeds ledger limit.");
const nonzero = signedIdr.refine((value) => value !== "0", "Amount cannot be zero.");
const positive = nonzero.refine((value) => !value.startsWith("-"), "Enter a positive amount.");
const totalAmount = z.string().regex(/^(0|-?[1-9][0-9]*)$/);
const instant = z.iso.datetime({ offset: true });
const commandInstant = instant.refine((value) => !/\.\d{7,}/.test(value), "Invalid timestamp.")
  .transform((value) => {
    const fraction = /\.(\d+)/.exec(value)?.[1] ?? "";
    const micros = fraction.padEnd(6, "0");
    return new Date(value).toISOString().slice(0, 19) + "." + micros + "Z";
  });
const name = z.string().trim().min(1, "Enter a name.").max(60);
const description = z.string().trim().max(100).optional();
const note = z.string().trim().max(500).optional();

const opening = z.strictObject({ amountIdr: signedIdr, observedAt: commandInstant });
export const walletCreate = z.strictObject({
  name, type: walletType, protected: z.boolean().optional(), opening: opening.optional(),
}).refine((value) => !value.protected || isCashWallet(value.type), { path: ["protected"], message: "Choose a cash wallet type." });

export const walletUpdate = z.union([
  z.strictObject({ name: name.optional(), protected: z.boolean().optional() })
    .refine((value) => Object.keys(value).length > 0, "Enter at least one change."),
  z.strictObject({ archive: z.literal(true) }),
]);

export const openingsDraft = z.strictObject({
  openingWallets: z.array(walletCreate.refine((value) => value.opening !== undefined, {
    path: ["opening"], message: "Enter the balance and observation time.",
  })).min(1).max(3),
});

export const categoryCreate = z.strictObject({ name, kind: categoryKind });
export const categoryUpdate = z.strictObject({ name: name.optional(), archive: z.literal(true).optional() })
  .refine((value) => Object.keys(value).length > 0, "Enter at least one change.");

export const transactionDraft = z.strictObject({
  type: transactionType,
  walletId: uuid,
  toWalletId: uuid.optional(),
  categoryId: uuid.optional(),
  amountIdr: nonzero,
  effectiveAt: commandInstant,
  description,
  note,
}).superRefine((value, ctx) => {
  if (value.type !== "ADJUSTMENT" && value.amountIdr.startsWith("-")) {
    ctx.addIssue({ code: "custom", path: ["amountIdr"], message: "Enter a positive amount." });
  }
  if (value.type === "TRANSFER" && (!value.toWalletId || value.toWalletId === value.walletId)) {
    ctx.addIssue({ code: "custom", path: ["toWalletId"], message: "Choose a different destination wallet." });
  }
  if ((value.type !== "TRANSFER" && value.toWalletId) || (["TRANSFER", "ADJUSTMENT"].includes(value.type) && value.categoryId)) {
    ctx.addIssue({ code: "custom", path: ["type"], message: "Check the entry type and details." });
  }
});

const fee = z.strictObject({ amountIdr: positive, categoryId: uuid.optional(), note });
export const transactionCreate = z.strictObject({ transaction: transactionDraft, fee: fee.optional() })
  .refine((value) => !value.fee || value.transaction.type === "TRANSFER", "Transfer fee is only valid for transfers.");
export const transactionCorrection = z.strictObject({
  transaction: transactionDraft, fee: fee.optional(), feeDisposition: z.enum(["retain", "reverse", "replace"]).optional(),
}).refine((value) => !value.fee || value.transaction.type === "TRANSFER", "Transfer fee is only valid for transfers.");
export const transactionReversal = z.strictObject({ feeDisposition: z.enum(["retain", "reverse"]).optional() });

export const reconciliationCommand = z.union([
  z.strictObject({ observedAt: commandInstant, observedIdr: signedIdr }),
  z.strictObject({ observationId: uuid }),
]);

export const filtersSchema = z.object({
  walletId: uuid.optional(),
  categoryId: uuid.optional(),
  type: transactionType.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  search: z.string().trim().max(120).optional(),
  sort: z.enum(["new", "old"]).optional(),
  cursor: z.string().max(220).optional(),
}).refine((value) => !value.from || !value.to || value.from <= value.to, "Invalid date range.");

export const cursorSchema = z.tuple([instant, uuid]);

export const walletView = z.object({
  id: uuid, name: z.string(), type: walletType, protected: z.boolean(), balanceIdr: totalAmount,
  openedAt: instant.nullable(), archivedAt: instant.nullable(),
  allocatedIdr: totalAmount.optional(), allocatableIdr: totalAmount.optional(),
  protectedIdr: totalAmount.optional(), spendableIdr: totalAmount.optional(),
});
export const totalsView = z.object({
  assetsIdr: totalAmount, liabilitiesIdr: totalAmount, netWorthIdr: totalAmount, incomeIdr: totalAmount,
  expensesIdr: totalAmount, netCashFlowIdr: totalAmount, protectedIdr: totalAmount, spendableIdr: totalAmount,
});
export const walletListView = z.object({
  wallets: z.array(walletView), totals: totalsView, openingConfirmedAt: instant.nullable(),
});
export const categoryView = z.object({
  id: uuid, name: z.string(), kind: categoryKind, archivedAt: instant.nullable(),
});
export const transactionView = z.object({
  id: uuid, type: transactionType, purpose: z.enum(["ORDINARY", "OPENING", "RECONCILIATION"]), origin: z.enum(["MANUAL", "GMAIL"]),
  providers: z.array(z.enum(["BCA", "SHOPEEPAY"])).default([]),
  walletId: uuid, walletName: z.string(), toWalletId: uuid.nullable(), toWalletName: z.string().nullable(),
  categoryId: uuid.nullable(), categoryName: z.string().nullable(), amountIdr: nonzero,
  effectiveAt: instant, recordedAt: instant, description: z.string(), note: z.string(),
  reversesId: uuid.nullable(), replacesId: uuid.nullable(), feeForId: uuid.nullable(),
  reversedById: uuid.nullable(), replacementId: uuid.nullable(), activeFeeId: uuid.nullable(),
  activeFeeAmountIdr: totalAmount.nullable(), canChange: z.boolean(),
});
export const reconciliationView = z.object({
  id: uuid, observedAt: instant, observedIdr: totalAmount, expectedIdr: totalAmount,
  discrepancyIdr: totalAmount, adjustmentId: uuid.nullable(),
});

export function isCashWallet(type: WalletType) {
  return type !== "INVESTMENT" && type !== "LIABILITY";
}

export type WalletType = z.infer<typeof walletType>;
export type TransactionType = z.infer<typeof transactionType>;
export type Wallet = z.infer<typeof walletView>;
export type WalletList = z.infer<typeof walletListView>;
export type Transaction = z.infer<typeof transactionView>;
export type Category = z.infer<typeof categoryView>;
export type Reconciliation = z.infer<typeof reconciliationView>;
export type Filters = z.infer<typeof filtersSchema>;
export type TransactionDraft = z.infer<typeof transactionDraft>;
