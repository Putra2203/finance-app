import { headers, type Adapter, type Message } from "./providers";
import { transactionTable } from "./bca-html";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const intro = "You just made a transaction through myBCA.";
const fields = new Set([
  "Status", "Transaction Date", "Transfer Type", "Transaction Type", "Reference No.",
  "Company/Product Name", "Pay Amount", "Total Payment",
  "Transfer Amount", "Amount", "Fee", "Source Currency", "Transfer Currency",
  "Beneficiary Name", "Beneficiary Bank", "Transfer Method", "Payment to",
]);
const rupiahCurrency = "IDR - Indonesian Rupiah";
const MAX_FUTURE_SKEW_MS = 5 * 60_000;
const MAX_DELIVERY_LAG_MS = 24 * 60 * 60_000;

function reportedTime(value: string) {
  const match = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4}) ((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)$/.exec(value);
  if (!match) return undefined;
  const [, day, label, year, clock] = match;
  const month = months.indexOf(label) + 1;
  if (!month || Number(year) < 2004) return undefined;
  const date = `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
  const check = new Date(date + "T00:00:00Z");
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== date) return undefined;
  return `${date}T${clock}`;
}

/**
 * Resolve myBCA's WIB (+07:00) timestamp and cross-check it against Gmail's server-assigned
 * internalDate to prevent forged backdated/future timestamps while tolerating BCA's real
 * 15–45 min email queue delays.
 */
function verifiedEffectiveAt(localTime: string, internalDateMs: number): string | undefined {
  const parsed = Date.parse(`${localTime}+07:00`);
  if (Number.isNaN(parsed) || !Number.isFinite(internalDateMs)) return undefined;
  if (parsed > internalDateMs + MAX_FUTURE_SKEW_MS) return undefined;
  if (internalDateMs - parsed > MAX_DELIVERY_LAG_MS) return undefined;
  return new Date(parsed).toISOString();
}

function wholeRupiah(value: string, allowZero = false) {
  const match = /^IDR ((?:0|[1-9]\d{0,2}(?:,\d{3}){0,6}))\.00$/.exec(value);
  if (!match) return undefined;
  const amount = BigInt(match[1].replaceAll(",", ""));
  if (amount > 9223372036854775807n) return undefined;
  if (amount === 0n) return allowZero ? 0n : undefined;
  return amount > 0n ? amount : undefined;
}

function transactionLines(text: string) {
  if (!text.includes(intro)) return null;
  const values = new Map<string, string>();
  for (const line of text.split("\n")) {
    const splitAt = line.indexOf(":");
    if (splitAt < 0) continue;
    const field = line.slice(0, splitAt).trim();
    if (!fields.has(field)) continue;
    if (values.has(field)) return null;
    values.set(field, line.slice(splitAt + 1).trim());
  }
  return values;
}

/**
 * Verifies Gmail's own Authentication-Results header (mx.google.com / *.google.com)
 * confirms DKIM pass aligned with bca.co.id AND SPF or DMARC pass, and From is bca@bca.co.id.
 */
export function isAuthenticBca(message: Message): boolean {
  const from = headers(message, "from");
  if (from.length !== 1) return false;
  const addrMatch = /^(?:[^<>\r\n]*<([^<>\s]+)>|([^<>\s]+))$/.exec(from[0].trim());
  const sender = (addrMatch?.[1] ?? addrMatch?.[2])?.toLowerCase();
  if (sender !== "bca@bca.co.id") return false;

  const authHeaders = headers(message, "authentication-results");
  return authHeaders.some((raw) => {
    const normalized = raw.replace(/\s+/g, " ").trim().toLowerCase();
    const googleAuthServ = /^(?:mx\.google\.com|[a-z0-9-]+\.google\.com)\s*;/.test(normalized);
    if (!googleAuthServ) return false;
    const dkimPass = /(?:^|[\s;])dkim=pass\b/.test(normalized);
    const dkimAligned = /(?:header\.i=[^;\s]*@bca\.co\.id|header\.d=bca\.co\.id)(?:[\s;]|$)/.test(normalized);
    const spfOrDmarcPass = /(?:^|[\s;])(?:spf|dmarc)=pass\b/.test(normalized);
    return dkimPass && dkimAligned && spfOrDmarcPass;
  });
}

export const bcaAdapter: Adapter = {
  version: "bca-my-bca-journal-v4",
  verified: true,
  requiresBody: true,
  acceptsHtml: true,
  authentic: isAuthenticBca,
  parse(text, message, html) {
    const values = html ? transactionTable(html, intro, fields) : transactionLines(text);
    if (!values || values.get("Status") !== "Successful") return null;
    const transferType = values.get("Transfer Type");
    const transactionType = values.get("Transaction Type");
    if (values.has("Transfer Type") && values.has("Transaction Type")) return null;
    const reportedLocalTime = reportedTime(values.get("Transaction Date") ?? "");
    const rawReference = values.get("Reference No.")?.replace(/\s+/g, "") ?? "";
    if (!reportedLocalTime || !/^[A-Za-z0-9-]{8,128}$/.test(rawReference)) return null;

    const effectiveAt = verifiedEffectiveAt(reportedLocalTime, Number(message.internalDate));
    const maskedReference = "…" + rawReference.slice(-6);
    const base = {
      direction: "OUT" as const,
      currency: "IDR",
      reportedLocalTime,
      ...(effectiveAt ? { effectiveAt } : {}),
      reference: maskedReference,
      strongReference: rawReference,
      authoritativeReference: true,
    };

    // 1. BCA QRIS Payment -> eligible for Smart Auto-Post as EXPENSE
    if (transactionType === "QRIS Payment") {
      const amount = wholeRupiah(values.get("Total Payment") ?? "");
      if (amount === undefined) return null;
      return {
        ...base,
        classification: "merchant_payment",
        amountIdr: String(amount),
        counterparty: values.get("Payment to") || undefined,
        confidence: effectiveAt ? "high" : "review",
      };
    }

    // 2. BCA Virtual Account -> ShopeePay Top-Up -> eligible for Smart Auto-Post as TRANSFER (+ FEE)
    if (transferType === "Transfer to BCA Virtual Account") {
      if (!/^PT AIRPAY INTERNATIONAL [A-Z ]+ \/ SHOPEEPAY$/.test(values.get("Company/Product Name") ?? "")) return null;
      const amount = wholeRupiah(values.get("Pay Amount") ?? "");
      const total = wholeRupiah(values.get("Total Payment") ?? "");
      if (amount === undefined || total === undefined || total < amount) return null;
      const fee = total - amount;
      return {
        ...base,
        classification: "top_up",
        amountIdr: String(amount),
        ...(fee > 0n ? { feeIdr: String(fee) } : {}),
        reportedTotalIdr: String(total),
        counterparty: "ShopeePay",
        confidence: effectiveAt ? "high" : "review",
      };
    }

    // 3. Transfer to BCA Account (outgoing) -> always Review (expense vs internal transfer decision)
    if (transferType === "Transfer to BCA Account") {
      if (values.get("Source Currency") !== rupiahCurrency || values.get("Transfer Currency") !== rupiahCurrency) return null;
      const amount = wholeRupiah(values.get("Transfer Amount") ?? "");
      if (amount === undefined) return null;
      return {
        ...base,
        classification: "outgoing_transfer",
        amountIdr: String(amount),
        counterparty: values.get("Beneficiary Name") || undefined,
        confidence: "review",
      };
    }

    // 4. Inter-bank Transfer (e.g., Transfer to BANK BRI via BI FAST) -> Review with Amount + Fee pre-filled
    if (transferType && /^Transfer to [A-Z0-9 .&/-]{2,60}$/.test(transferType)) {
      const amount = wholeRupiah(values.get("Amount") ?? "");
      if (amount === undefined) return null;
      const feeRaw = values.get("Fee");
      const fee = feeRaw !== undefined ? wholeRupiah(feeRaw, true) : 0n;
      if (fee === undefined) return null;
      const beneficiary = values.get("Beneficiary Name")?.trim();
      const bank = values.get("Beneficiary Bank")?.trim();
      const counterparty = [beneficiary, bank].filter(Boolean).join(" · ").slice(0, 100) || undefined;
      return {
        ...base,
        classification: "outgoing_transfer",
        amountIdr: String(amount),
        ...(fee > 0n ? { feeIdr: String(fee) } : {}),
        counterparty,
        confidence: "review",
      };
    }

    return null;
  },
};
