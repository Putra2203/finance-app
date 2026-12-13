import type { Adapter } from "./providers";
import { transactionTable } from "./bca-html";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const intro = "You just made a transaction through myBCA.";
const fields = new Set([
  "Status", "Transaction Date", "Transfer Type", "Transaction Type", "Reference No.",
  "Company/Product Name", "Pay Amount", "Total Payment",
  "Transfer Amount", "Source Currency", "Transfer Currency", "Beneficiary Name", "Payment to",
]);
const rupiahCurrency = "IDR - Indonesian Rupiah";

function reportedTime(value: string) {
  const match = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4}) ((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)$/.exec(value);
  if (!match) return undefined;
  const [, day, label, year, clock] = match;
  const month = months.indexOf(label) + 1;
  if (!month || Number(year) < 2004) return undefined;
  const date = `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
  // UTC is used only to check the calendar date. The email's time zone is unknown.
  const check = new Date(date + "T00:00:00Z");
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== date) return undefined;
  return `${date}T${clock}`;
}

function wholeRupiah(value: string) {
  const match = /^IDR ((?:0|[1-9]\d{0,2}(?:,\d{3}){0,6}))\.00$/.exec(value);
  if (!match) return undefined;
  const amount = BigInt(match[1].replaceAll(",", ""));
  return amount > 0n && amount <= 9223372036854775807n ? amount : undefined;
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

export const bcaAdapter: Adapter = {
  version: "bca-my-bca-journal-v3",
  verified: false,
  requiresBody: true,
  acceptsHtml: true,
  authentic: () => false,
  parse(text, _message, html) {
    const values = html ? transactionTable(html, intro, fields) : transactionLines(text);
    if (!values || values.get("Status") !== "Successful") return null;
    const transferType = values.get("Transfer Type");
    const transactionType = values.get("Transaction Type");
    if (values.has("Transfer Type") && values.has("Transaction Type")) return null;
    const reportedLocalTime = reportedTime(values.get("Transaction Date") ?? "");
    const reference = values.get("Reference No.")?.replace(/\s+/g, "") ?? "";
    if (!reportedLocalTime || !/^[A-Za-z0-9-]{8,128}$/.test(reference)) return null;
    const observed = {
      direction: "OUT", currency: "IDR", reportedLocalTime, reference: "…" + reference.slice(-6), confidence: "review",
    } as const;

    if (transferType === "Transfer to BCA Virtual Account") {
      if (!/^PT AIRPAY INTERNATIONAL [A-Z ]+ \/ SHOPEEPAY$/.test(values.get("Company/Product Name") ?? "")) return null;
      const amount = wholeRupiah(values.get("Pay Amount") ?? "");
      const total = wholeRupiah(values.get("Total Payment") ?? "");
      if (amount === undefined || total === undefined || total < amount) return null;
      return { ...observed, classification: "top_up", amountIdr: String(amount),
        reportedTotalIdr: String(total), counterparty: "ShopeePay" };
    }
    if (transferType === "Transfer to BCA Account") {
      if (values.get("Source Currency") !== rupiahCurrency || values.get("Transfer Currency") !== rupiahCurrency) return null;
      const amount = wholeRupiah(values.get("Transfer Amount") ?? "");
      return amount === undefined ? null : { ...observed, classification: "outgoing_transfer",
        amountIdr: String(amount), counterparty: values.get("Beneficiary Name") || undefined };
    }
    if (transactionType === "QRIS Payment") {
      const amount = wholeRupiah(values.get("Total Payment") ?? "");
      return amount === undefined ? null : { ...observed, classification: "merchant_payment",
        amountIdr: String(amount), counterparty: values.get("Payment to") || undefined };
    }
    return null;
  },
};
