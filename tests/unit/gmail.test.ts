import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  bcaQrisHtml, bcaQrisText, bcaTopUpHtml, bcaTopUpRows, bcaTopUpText, bcaTransferHtml,
  bcaTransferText, fixtureAdapter, fixtureMail, fixtureSender, fixtureSubject,
} from "../fixtures/gmail";
import { equal, nonce, open, seal } from "../../src/modules/gmail/oauth/crypto";
import { authorizationUrl, readonlyScope, refresh, requestGoogle, validateScope, verifiedSubject } from "../../src/modules/gmail/oauth/google";
import { identify, liveAdapters, normalizedSource, plainText } from "../../src/modules/gmail/parsers/providers";
import { backfillQuery } from "../../src/modules/gmail/sync/runner";
import type { GmailEnv } from "../../src/modules/gmail/env";

const env = { keyVersion: "1", keys: new Map([["1", Buffer.alloc(32, 1)], ["2", Buffer.alloc(32, 2)]]),
  clientId: "fixture-client", clientSecret: "fixture-secret", redirectUri: "http://127.0.0.1:3000/api/gmail/callback" } as GmailEnv;
const walletId = "ad62c27d-4640-4895-a279-7e92f1bfa246";
const setup = { enabled: true, sender: fixtureSender("BCA"), subject: fixtureSubject, walletId };
const config = { intervalMinutes: 5, matchMinutes: 15, providers: { BCA: setup } };
const fixture = { date: "2026-05-01T09:00:00+07:00", classification: "merchant_payment", direction: "OUT", gross: "25000", ref: "test-ref" };

afterEach(() => vi.unstubAllGlobals());

describe("M3 provider and provenance boundary", () => {
  it("filters by exact configured sender/subject and rejects ambiguous or spoofed headers", () => {
    const mail = fixtureMail("one", "BCA", fixture);
    expect(identify(mail, config)).toBe("BCA");
    expect(identify(fixtureMail("spoof", "BCA", fixture, { spoofed: true }), config)).toBeNull();
    expect(identify(mail, { ...config, providers: { BCA: setup, SHOPEEPAY: setup } })).toBeNull();
    expect(identify({ ...mail, labelIds: ["SPAM"] }, config)).toBeNull();
    expect(identify({ ...mail, payload: { ...mail.payload, headers: [...mail.payload.headers!, mail.payload.headers![0]] } }, config)).toBeNull();
    expect(backfillQuery(config, "2026-05-01")).toContain(`after:${Date.parse("2026-04-30T17:00:00Z") / 1000 - 1}`);
  });
  it("parses bounded plain text, skips attachments and HTML, and never trusts a production placeholder", () => {
    const mail = fixtureMail("one", "BCA", fixture);
    expect(plainText(mail)).toContain("gross=25000");
    expect(plainText(mail)).not.toMatch(/ignore|<script>/);
    expect(plainText({ ...mail, payload: { mimeType: "text/plain", body: { data: Buffer.alloc(49_000, 65).toString("base64url") } } })).toBe("");
    expect(normalizedSource("BCA", mail, setup, fixtureAdapter)).toMatchObject({ reason: null, details: {
      amountIdr: "25000", effectiveAt: "2026-05-01T02:00:00.000Z", bundle: { transaction: { type: "EXPENSE" } },
    } });
    for (const provider of ["BCA", "SHOPEEPAY"] as const) {
      expect(normalizedSource(provider, mail, setup, liveAdapters[provider]).reason).toBe("unsupported_format");
    }
  });
  it("requires review for low confidence, generic transfers, malformed or missing fields, currency and mapping", () => {
    const parse = (values: Record<string, string> | null, adapter = fixtureAdapter) =>
      normalizedSource("BCA", fixtureMail("one", "BCA", values), setup, adapter);
    expect(parse({ ...fixture, confidence: "review" }).reason).toBe("uncertain_provenance");
    expect(parse({ ...fixture, classification: "outgoing_transfer" }).reason).toBe("uncertain_classification");
    expect(parse({ ...fixture, classification: "incoming_transfer", direction: "IN" }).reason).toBe("uncertain_classification");
    expect(parse({ ...fixture, gross: "9.50" }).reason).toBe("invalid_amount");
    expect(parse({ ...fixture, gross: "9223372036854775808" }).reason).toBe("invalid_amount");
    expect(parse({ ...fixture, currency: "USD" }).reason).toBe("invalid_currency");
    expect(parse({ ...fixture, date: "" }).reason).toBe("parser_failure");
    expect(parse(null).reason).toBe("unsupported_format");
    expect(normalizedSource("BCA", fixtureMail("one", "BCA", fixture), { ...setup, walletId: undefined }, fixtureAdapter).reason).toBe("wallet_mapping");
    expect(normalizedSource("BCA", fixtureMail("one", "BCA", fixture, { marker: false }), setup, fixtureAdapter).reason).toBe("uncertain_provenance");
    expect(parse({ ...fixture, classification: "refund", direction: "IN" }).details).toMatchObject({ bundle: { transaction: { type: "REFUND" } } });
    expect(parse({ ...fixture, classification: "internal_transfer", gross: "201000", fee: "1000", pair: "pair-1" })
      .details).toMatchObject({ amountIdr: "200000", feeIdr: "1000", transfer: true });
  });
});

describe("myBCA journal formats from the screenshots", () => {
  function source(text: string, mimeType = "text/plain") {
    const mail = fixtureMail("bca-screen-review", "BCA", null);
    mail.payload.parts = [{ mimeType, body: { data: Buffer.from(text).toString("base64url") } }];
    return normalizedSource("BCA", mail, setup, liveAdapters.BCA);
  }

  it("extracts one outgoing top-up for review without inferring a time zone, fee or verified reference", () => {
    const candidate = source(bcaTopUpText);
    expect(candidate).toMatchObject({ provider: "BCA", reason: "unverified_format", details: {
      classification: "top_up", direction: "OUT", amountIdr: "75000", reportedTotalIdr: "75000",
      reportedLocalTime: "2026-02-07T10:20:30", counterparty: "ShopeePay", reference: "…123456", verified: false,
    } });
    expect(candidate.details).not.toHaveProperty("effectiveAt", expect.anything());
    expect(candidate.details).not.toHaveProperty("feeIdr", expect.anything());
    expect(candidate.details).not.toHaveProperty("bundle", expect.anything());
    expect(candidate).not.toHaveProperty("strongKey", expect.anything());
    expect(JSON.stringify(candidate)).not.toMatch(/0000xxxx00|NAMA UJI|TEST-REF/);
  });

  it("extracts the observed three-column HTML table from a multipart message", () => {
    const body = bcaTopUpHtml
      .replace("75,000.00", "<b>75,000.00</b>")
      .replace("IDR <b>", "IDR&nbsp;<b>");
    const candidate = source(body, "text/html");
    expect(candidate).toMatchObject({ version: "bca-my-bca-journal-v3", reason: "unverified_format", details: {
      classification: "top_up", amountIdr: "75000", reportedTotalIdr: "75000", verified: false,
    } });
    expect(JSON.stringify(candidate)).not.toMatch(/example.invalid|TEST-REF|PENGGUNA UJI/);
  });

  it.each([
    ["text/plain", bcaTransferText],
    ["text/html", bcaTransferHtml],
  ])("reads outgoing BCA transfers for review (%s)", (mime, body) => {
    const candidate = source(body, mime);
    expect(candidate).toMatchObject({ reason: "unverified_format", details: {
      classification: "outgoing_transfer", direction: "OUT", amountIdr: "21000", counterparty: "PENERIMA CONTOH",
      reportedLocalTime: "2026-03-09T11:22:33", reference: "…123456", transfer: false, verified: false,
    } });
    expect(candidate.details).not.toHaveProperty("effectiveAt", expect.anything());
    expect(JSON.stringify(candidate)).not.toMatch(/TEST-TRF|0000000001|CATATAN UJI/);
  });

  it.each([
    ["text/plain", bcaQrisText],
    ["text/html", bcaQrisHtml.replace("TEST-QRIS-987654", "TEST-QRIS-<br>987654")],
  ])("reads QRIS expenses for review (%s)", (mime, body) => {
    const candidate = source(body, mime);
    expect(candidate).toMatchObject({ reason: "unverified_format", details: {
      classification: "merchant_payment", direction: "OUT", amountIdr: "27500", counterparty: "TOKO CONTOH",
      reportedLocalTime: "2026-03-09T14:24:34", reference: "…987654", verified: false,
    } });
    expect(candidate.details).not.toHaveProperty("effectiveAt", expect.anything());
    expect(JSON.stringify(candidate)).not.toMatch(/TEST-QRIS|000000000000000000[12]|LOKASI UJI/);
  });

  it("rejects conflicting types, non-IDR transfers and ambiguous visible receipt rows", () => {
    expect(source(bcaTransferText + "\nTransaction Type : QRIS Payment").reason).toBe("unsupported_format");
    expect(source(bcaTransferText.replace("Transfer Currency : IDR", "Transfer Currency : USD")).reason).toBe("unsupported_format");
    expect(source(bcaQrisText.replace("Successful", "Failed")).reason).toBe("unsupported_format");
    expect(source(bcaQrisText.replace("27,500.00", "27,500.25")).reason).toBe("unsupported_format");
    expect(source(bcaQrisHtml.replace("</table>", "<tr><td>Total Payment</td><td>: IDR 1.00</td></tr></table>"),
      "text/html").reason).toBe("unsupported_format");
  });

  it("ignores active or hidden content and rejects duplicate or attached HTML transaction tables", () => {
    const example = (extra: string) => bcaTopUpHtml.replace("</body>", extra + "</body>");
    const table = `<table>${bcaTopUpRows}</table>`;
    const hidden = `<script type="text/plain">${table}</script><div hidden>${table}</div><!--${table}-->`;
    expect(source(example(hidden), "text/html").reason).toBe("unverified_format");
    expect(source(example(`<div class="table-box">${table}</div>`), "text/html").reason).toBe("unsupported_format");
    expect(source(bcaTopUpHtml.replace(`<table>${bcaTopUpRows}</table>`, hidden), "text/html").reason).toBe("unsupported_format");
    const mail = fixtureMail("bca-attachment", "BCA", null);
    mail.payload.parts = [{ mimeType: "text/html", filename: "attached.html", body: { data: Buffer.from(bcaTopUpHtml).toString("base64url") } }];
    expect(normalizedSource("BCA", mail, setup, liveAdapters.BCA).reason).toBe("unsupported_format");
    expect(source(bcaTopUpHtml + " ".repeat(49_000), "text/html").reason).toBe("unsupported_format");
  });

  it("matches the observed sender and subject only through the owner's filter", () => {
    const mail = fixtureMail("bca-filter", "BCA", null);
    mail.payload.headers = [
      { name: "From", value: "BCA <bca@bca.co.id>" },
      { name: "Subject", value: "Internet Transaction Journal" },
    ];
    const settings = { ...config, providers: {
      BCA: { ...setup, sender: "bca@bca.co.id", subject: "Internet Transaction Journal" },
    } };
    expect(identify(mail, settings)).toBe("BCA");
    mail.payload.headers[0].value = "BCA <bca@bca.co.id.example.invalid>";
    expect(identify(mail, settings)).toBeNull();
  });

  it("shows differing totals for review without assigning the difference as a fee", () => {
    const item = source(bcaTopUpText.replace("Total Payment : IDR 75,000.00", "Total Payment : IDR 76,000.00"));
    expect(item.details).toMatchObject({ amountIdr: "75000", reportedTotalIdr: "76000" });
    expect(item.details).not.toHaveProperty("feeIdr", expect.anything());
  });

  it("rejects ambiguous fields, non-success status, other destinations and unsupported amount or MIME formats", () => {
    for (const text of [
      bcaTopUpText + "\nPay Amount : IDR 1.00",
      bcaTopUpText.replace("Successful", "Pending"),
      bcaTopUpText.replace(" / SHOPEEPAY", " / OTHER"),
      bcaTopUpText.replace("7 Feb", "31 Feb"),
      bcaTopUpText.replace("75,000.00", "75,000.50"),
      bcaTopUpText.replace("Pay Amount : IDR", "Pay Amount : USD"),
    ]) expect(source(text).reason).toBe("unsupported_format");
    expect(source(bcaTopUpText, "text/html").reason).toBe("unsupported_format");
  });
});

describe("M3 OAuth", () => {
  it("uses PKCE and minimal scopes and verifies versioned AEAD context", () => {
    const url = new URL(authorizationUrl(env, nonce(), nonce(), nonce()));
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")?.split(" ")).toEqual([readonlyScope, "openid"]);
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.has("client_secret")).toBe(false);
    expect(() => validateScope(readonlyScope, true)).toThrow("scope_mismatch");
    expect(() => validateScope(readonlyScope + " openid https://mail.google.com/", true)).toThrow("scope_mismatch");
    const token = seal(env, "test-refresh", "token:A:connection");
    expect(token).not.toContain("test-refresh");
    expect(seal(env, "test-refresh", "token:A:connection")).not.toBe(token);
    expect(open({ ...env, keyVersion: "2" }, token, "token:A:connection")).toBe("test-refresh");
    expect(() => open(env, token, "token:B:connection")).toThrow();
    const parts = token.split(".");
    parts[3] = Buffer.from("modified").toString("base64url");
    expect(() => open(env, parts.join("."), "token:A:connection")).toThrow();
    expect(equal("abc", "ab")).toBe(false);
  });

  it("rejects unverifiable signature, nonce, audience, expiry and issuer", async () => {
    const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const sendKeys = async () => ({ keys: [{ ...keys.publicKey.export({ format: "jwk" }), kid: "fixture-key" }] });
    const encode = (data: object) => Buffer.from(JSON.stringify(data)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const claims = { sub: "mailbox-123", aud: env.clientId, iss: "https://accounts.google.com", iat: now - 5, exp: now + 300, nonce: "fixture" };
    function jwt(values: object) {
      const input = encode({ kid: "fixture-key", alg: "RS256" }) + "." + encode({ ...claims, ...values });
      return input + "." + sign("RSA-SHA256", Buffer.from(input), keys.privateKey).toString("base64url");
    }
    await expect(verifiedSubject(jwt({}), env.clientId, "fixture", sendKeys)).resolves.toBe("mailbox-123");
    for (const values of [{ aud: "other" }, { nonce: "other" }, { iss: "https://bad.example" }, { exp: now - 1 }]) {
      await expect(verifiedSubject(jwt(values), env.clientId, "fixture", sendKeys)).rejects.toThrow("invalid_identity");
    }
    await expect(verifiedSubject(jwt({}).split(".").slice(0, 2).join(".") + ".invalid", env.clientId, "fixture", sendKeys))
      .rejects.toThrow("invalid_identity");
  });

  it("refreshes over a fixed endpoint and normalizes revoked grants, rate limits and network errors", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ access_token: "test-access", expires_in: 3600, token_type: "Bearer" }))
      .mockResolvedValueOnce(Response.json({ error: "invalid_grant", error_description: "sensitive detail" }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ error: { errors: [{ reason: "userRateLimitExceeded" }] } }, { status: 403, headers: { "Retry-After": "240" } }))
      .mockRejectedValueOnce(new Error("sensitive network payload"));
    vi.stubGlobal("fetch", fetch);
    await expect(refresh(env, "test-refresh")).resolves.toMatchObject({ access_token: "test-access" });
    expect(fetch.mock.calls[0][0]).toBe("https://oauth2.googleapis.com/token");
    await expect(refresh(env, "test-refresh")).rejects.toThrow("reauthorize");
    await expect(requestGoogle("https://example.invalid")).rejects.toMatchObject({ code: "rate_limit", retrySeconds: 240 });
    await expect(requestGoogle("https://example.invalid")).rejects.toThrow("network");
  });
});
