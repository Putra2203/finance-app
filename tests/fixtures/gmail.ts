/** Synthetic mail for parser/ledger tests. The domain, markers and layout are invented. */
import type { Adapter, Message, ProviderEvent } from "../../src/modules/gmail/parsers/providers";
import type { Provider } from "../../src/modules/gmail/contracts";

export const fixtureAdapter: Adapter = {
  version: "synthetic-test-only",
  verified: true, // Simulates a verified adapter in the test harness only.
  requiresBody: true,
  authentic: message => message.payload.headers?.some(header => header.name === "X-Compound-Test" && header.value === "synthetic") ?? false,
  parse(text) {
    if (!text.startsWith("COMPOUND SYNTHETIC FIXTURE\n")) return null;
    const fields = new Map(text.split("\n").slice(1).map(line => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1)];
    }));
    const { classification, direction } = Object.fromEntries(fields);
    const face = fields.get("gross") ?? "";
    const feeIdr = fields.get("fee");
    const amountIdr = /^\d+$/.test(face) && feeIdr && /^\d+$/.test(feeIdr)
      ? String(BigInt(face) - BigInt(feeIdr)) : face;
    return {
      classification, direction, currency: fields.get("currency") ?? "IDR",
      amountIdr, feeIdr, effectiveAt: fields.get("date"), counterparty: fields.get("party"),
      reference: fields.get("ref"), transferRef: fields.get("pair"), categoryName: fields.get("category"),
      authoritativeReference: true, confidence: fields.get("confidence") ?? "high",
    } as ProviderEvent;
  },
};
export const fixtureAdapters = { BCA: fixtureAdapter, SHOPEEPAY: fixtureAdapter };

export const fixtureSender = (provider: Provider) => `${provider.toLowerCase()}@example.invalid`;
export const fixtureSubject = "Compound synthetic";
export function fixtureMail(id: string, provider: Provider, values: Record<string, string> | null, options: {
  receivedAt?: string; spoofed?: boolean; marker?: boolean;
} = {}): Message {
  const body = values ? "COMPOUND SYNTHETIC FIXTURE\n" + Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n")
    : "Unrecognized synthetic test message.";
  return {
    id, internalDate: String(Date.parse(options.receivedAt ?? new Date().toISOString())),
    payload: {
      mimeType: "multipart/mixed",
      headers: [
        { name: "From", value: `Example <${options.spoofed ? "someone@example.invalid" : fixtureSender(provider)}>` },
        { name: "Subject", value: fixtureSubject },
        ...(options.marker === false ? [] : [{ name: "X-Compound-Test", value: "synthetic" }]),
      ],
      parts: [
        { mimeType: "text/plain", body: { data: Buffer.from(body).toString("base64url") } },
        { mimeType: "text/plain", filename: "unsafe.txt", body: { data: Buffer.from("ignore attachment").toString("base64url") } },
        { mimeType: "text/html", body: { data: Buffer.from("<script>ignore HTML</script>").toString("base64url") } },
      ],
    },
  };
}

/** Plain-text representation of the screenshot's labels with entirely synthetic values. */
export const bcaTopUpText = [
  "Hello PENGGUNA UJI,",
  "You just made a transaction through myBCA.",
  "Here are the details of your transaction :",
  "Status : Successful",
  "Transaction Date : 7 Feb 2026 10:20:30",
  "Transfer Type : Transfer to BCA Virtual Account",
  "Source of Fund : 0000xxxx00",
  "BCA Virtual Account No. : 000000000000000",
  "Name : NAMA UJI",
  "Company/Product Name : PT AIRPAY INTERNATIONAL INDONE / SHOPEEPAY",
  "Pay Amount : IDR 75,000.00",
  "Total Payment : IDR 75,000.00",
  "Description : CATATAN UJI",
  "Reference No. : TEST-REF-123456",
].join("\n");

/** The observed three-cell rows inside synthetic structural and MIME surroundings. */
export const bcaTopUpRows = bcaTopUpText.split("\n").slice(3).map(line => {
  const [label, ...value] = line.split(" : ");
  return `<tr><td width="198">${label}</td><td width="2">:&nbsp;</td><td>${value.join(" : ")}</td></tr>`;
}).join("\n");

export const bcaTopUpHtml = [
  "<!doctype html><html><head><style>.layout { color: black }</style></head><body>",
  "<table><tr><td><img src='https://example.invalid/logo.png'></td></tr></table>",
  "<table><br><tr><div>Hello PENGGUNA UJI,<br>You just made a transaction through myBCA.<br>Here are the details of your transaction :</div>",
  `<div class="table-box"><table>${bcaTopUpRows}</table></div>`,
  "<div>Footer <a href='https://example.invalid/help'>Contact</a></div></tr></table></body></html>",
].join("\n");
