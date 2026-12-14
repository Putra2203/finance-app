import { formatDate, formatIdr, formatTime24 } from "@/modules/account/settings/format";
import type { Transaction, TransactionType, WalletType } from "./contracts";

export const transactionLabel: Record<TransactionType, string> = {
  INCOME: "Income",
  EXPENSE: "Expense",
  TRANSFER: "Transfer",
  REFUND: "Refund",
  FEE: "Fee",
  ADJUSTMENT: "Adjustment",
};

export const walletLabel: Record<WalletType, string> = {
  BANK: "Bank account",
  E_WALLET: "E-wallet",
  CASH: "Cash",
  SAVINGS: "Savings",
  INVESTMENT: "Investment",
  LIABILITY: "Liability",
};

export function money(value: string, locale?: string, signed = false) {
  const amount = BigInt(value);
  const sign = amount < 0n ? "−" : signed && amount > 0n ? "+" : "";
  return sign + formatIdr((amount < 0n ? -amount : amount).toString(), locale);
}

export function transactionAmount(transaction: Transaction, walletId?: string, liability = false) {
  const isTransfer = transaction.type === "TRANSFER";
  const negative = isTransfer ? walletId === transaction.walletId : ["EXPENSE", "FEE"].includes(transaction.type);
  const amount = BigInt(transaction.amountIdr);
  const signedAmount = negative !== Boolean(transaction.reversesId) ? -amount : amount;
  return (liability && transaction.type !== "ADJUSTMENT" ? -signedAmount : signedAmount).toString();
}

export function dateLabel(date: string, timeZone: string, _locale?: string, withTime = true) {
  void _locale;
  const formattedDate = formatDate(date, timeZone);
  if (!withTime) return formattedDate;
  return `${formattedDate} · ${formatTime24(date, timeZone)}`;
}

export function localInput(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}`;
}

export function localToInstant(input: string, timeZone: string) {
  const local = input.length === 16 ? `${input}:00` : input;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(local)) return null;
  const clock = Date.parse(`${local}Z`);
  if (!Number.isFinite(clock)) return null;

  // Resolve the account timezone independently of the device. Reject missing or ambiguous local times.
  const possibleOffsets = [-86_400_000, 0, 86_400_000].map((window) => {
    const probe = clock + window;
    return Date.parse(`${localInput(new Date(probe), timeZone)}Z`) - probe;
  });
  const candidates = [...new Set(possibleOffsets)]
    .map((offset) => new Date(clock - offset))
    .filter((date) => localInput(date, timeZone) === local);
  return candidates.length === 1 ? candidates[0].toISOString() : null;
}
