import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { localSupabase } from "../fixtures/supabase";
import { bcaQrisHtml, bcaTopUpHtml, bcaTransferHtml, fixtureAdapters, fixtureMail, fixtureSender, fixtureSubject } from "../fixtures/gmail";
import { workerRpc } from "../../src/modules/gmail/server";
import { type Health, type ReviewItem } from "../../src/modules/gmail/contracts";
import type { GmailEnv } from "../../src/modules/gmail/env";
import { seal, tokenContext } from "../../src/modules/gmail/oauth/crypto";
import { GoogleError } from "../../src/modules/gmail/oauth/google";
import { runSync } from "../../src/modules/gmail/sync/runner";
import type { GmailTransport } from "../../src/modules/gmail/sync/transport";
import { summarize, type Snapshot } from "../../src/modules/budget/summary";

test("M3 uses the real leased database and balanced ledger with synthetic Gmail transport", async t => {
  const { provision, anonymous, sql } = localSupabase();
  const owner = await provision("Pemilik Uji");
  t.after(owner.remove);
  const client = anonymous();
  assert.ifError((await client.auth.signInWithPassword(owner)).error);
  const env = {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey: process.env.TEST_SUPABASE_SERVICE_KEY!,
    keyVersion: "1", keys: new Map([["1", Buffer.alloc(32, 1)]]),
  } as GmailEnv;
  const worker = workerRpc(env);
  const work = <T>(operation: string, payload = {}) => worker<T>(operation, owner.id, payload);
  const rpc = async <T>(fn: string, args?: object) => {
    const { data, error } = await client.rpc(fn, args);
    if (error) throw new Error(error.message, { cause: error.code });
    return data as T;
  };
  const command = <T>(operation: string, payload: object) => rpc<T>("ledger_command", { operation, command_key: randomUUID(), payload });
  const call = <T>(operation: string, payload: object = {}) => rpc<T>("gmail_owner", { operation, payload });
  const status = () => call<Health>("status");
  const queue = () => call<ReviewItem[]>("review");
  const totals = () => rpc<Snapshot>("budget_snapshot").then(raw => summarize(raw));
  const find = async (reason: string) => (await queue()).find(item => item.reason === reason)!;
  const observedAt = new Date(Date.now() - 172_800_000).toISOString();
  const at = sql(`select to_char(greatest(now()-interval '2 seconds',
    date_trunc('day',now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')
    at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`);
  const bca = await command<{ id: string }>("wallet.create", { name: "BCA", type: "BANK", opening: { amountIdr: "6000000", observedAt } });
  const pay = await command<{ id: string }>("wallet.create", { name: "ShopeePay", type: "E_WALLET", opening: { amountIdr: "0", observedAt } });
  const config = { importStart: "2024-01-01", intervalMinutes: 5, matchMinutes: 15, providers: {
    BCA: { enabled: true, walletId: bca.id, sender: fixtureSender("BCA"), subject: fixtureSubject },
    SHOPEEPAY: { enabled: true, walletId: pay.id, sender: fixtureSender("SHOPEEPAY"), subject: fixtureSubject },
  } };
  await call("config", config);
  await rpc("budget_command", { operation: "create", command_key: randomUUID(), payload: {
    cycle: "calendar", limitIdr: "2000000", monthlyThreshold: 80, categoryThreshold: 80,
    dailyThreshold: 100, minimumCashIdr: "0", rollover: false, categories: [],
  } });

  async function oauthTake(digest: string) {
    await work("oauth_start", { digest, proof: "synthetic-encrypted-proof" });
    return work<{ id: string; generation: string; attempt: string; credential: string | null }>("oauth_take", { digest });
  }
  await t.test("one-time OAuth state, subject binding, active owner and private credential grants", async () => {
    const pending = await oauthTake("test-state");
    await assert.rejects(work("oauth_take", { digest: "test-state" }), /invalid_state/);
    await assert.rejects(work("oauth_take", { digest: "wrong-state" }), /invalid_state/);
    const credential = seal(env, "synthetic-refresh", tokenContext(owner.id, pending.id));
    await work("oauth_finish", { generation: pending.generation, attempt: pending.attempt, subject: "test-mailbox",
      email: "gmail-owner@example.invalid", credential });
    const reconnect = await oauthTake("another-test-state");
    await assert.rejects(work("oauth_finish", { generation: reconnect.generation, attempt: reconnect.attempt,
      subject: "different-mailbox", email: "other@example.invalid", credential }), /mailbox_changed/);
    assert.ok(!(JSON.stringify(await status())).includes(credential));
    assert.ok((await client.rpc("gmail_worker", { operation: "oauth_take", owner_id: owner.id })).error);
    assert.ok((await client.schema("private").from("gmail_connections").select("credential")).error);
    assert.ok((await client.from("transaction_sources").select("details")).error);
    assert.ok((await anonymous().rpc("gmail_owner", { operation: "status" })).error);
    const outsider = await provision();
    t.after(outsider.remove);
    const other = anonymous();
    assert.ifError((await other.auth.signInWithPassword(outsider)).error);
    for (const operation of ["status", "review", "resolve", "config"]) {
      assert.ok((await other.rpc("gmail_owner", { operation, payload: {} })).error);
    }
    await assert.rejects(worker("claim", outsider.id, { trigger: "manual" }), /forbidden/);
  });

  let idSequence = 200n;
  const mailbox = new Map<string, ReturnType<typeof fixtureMail>>();
  const phaseOrder: string[] = [];
  let currentIds: string[] = [];
  let latePage: string | null = null;
  const transport: GmailTransport = {
    profile: async () => { phaseOrder.push("profile"); return { historyId: "200", emailAddress: "gmail-owner@example.invalid" }; },
    search: async (_query, token) => {
      phaseOrder.push("search:" + (token ?? "first"));
      return latePage && !token ? { messages: currentIds.map(id => ({ id })), nextPageToken: latePage }
        : { messages: token ? [] : currentIds.map(id => ({ id })) };
    },
    history: async historyId => {
      phaseOrder.push("history:" + historyId);
      const high = String(++idSequence);
      return { historyId: high, history: [{ id: high, messagesAdded: currentIds.map(id => ({ message: { id } })) }] };
    },
    message: async id => mailbox.get(id) ?? null,
  };
  function add(id: string, provider: "BCA" | "SHOPEEPAY", fields: Record<string, string> | null) {
    mailbox.set(id, fixtureMail(id, provider, fields ? { date: at, ...fields } : null));
  }
  const allowRun = () => sql(`update private.gmail_connections set due_at=now()-interval '1 second' where user_id='${owner.id}'`);
  async function tick(ids: string[], replacement: GmailTransport = transport, withFixtures = true) {
    currentIds = ids;
    allowRun();
    return runSync(worker, env, null, "cron", {
      transport: async () => replacement, adapters: withFixtures ? fixtureAdapters : undefined,
    });
  }
  const outgoing = { classification: "internal_transfer", direction: "OUT", gross: "201000", fee: "1000", ref: "bca-1", pair: "match-1" };
  const incoming = { classification: "top_up", direction: "IN", gross: "200000", ref: "pay-1", pair: "match-1" };
  const payment = { classification: "wallet_payment", direction: "OUT", gross: "25000", ref: "payment-1", party: "Synthetic food" };
  const review = (id: string, payload: object) => call<{ transactionId: string | null }>("resolve", { id, ...payload });

  await t.test("C/D: high-water precedes paginated backfill and a delayed verified pair posts principal plus fee once", async () => {
    add("bca-out", "BCA", outgoing);
    latePage = "next-token";
    assert.equal((await tick(["bca-out"])).outcome, "partial");
    assert.deepEqual(phaseOrder.slice(0, 2), ["profile", "search:first"]);
    assert.equal((await status()).phase, "backfill");
    assert.equal((await totals()).totals.netWorthIdr, "6000000");
    assert.equal((await find("unmatched_transfer")).provider, "BCA");
    assert.equal((await tick([])).outcome, "partial");
    assert.equal((await status()).phase, "history");
    assert.ok(phaseOrder.includes("search:next-token"));
    latePage = null;
    add("pay-in", "SHOPEEPAY", incoming);
    assert.equal((await tick(["pay-in"])).outcome, "success");
    assert.ok(phaseOrder.includes("history:200"));
    const summary = await totals();
    assert.equal(summary.wallets.find(wallet => wallet.id === bca.id)?.balanceIdr, "5799000");
    assert.equal(summary.wallets.find(wallet => wallet.id === pay.id)?.balanceIdr, "200000");
    assert.equal(summary.totals.netWorthIdr, "5999000");
    assert.equal(summary.totals.expensesIdr, "1000");
    assert.equal(summary.totals.incomeIdr, "0");
    assert.equal((await queue()).length, 0);
    assert.equal(sql(`select count(*) from private.transaction_matches where user_id='${owner.id}'`), "1");
    assert.equal(sql(`select count(*) from public.transactions where user_id='${owner.id}' and origin='GMAIL'`), "2");
    await tick(["pay-in", "bca-out"]);
    assert.equal((await totals()).totals.expensesIdr, "1000");
  });

  await t.test("A/B: expense, duplicate replay and unique references for identical legitimate payments", async () => {
    add("payment-1", "SHOPEEPAY", payment);
    add("payment-replay", "SHOPEEPAY", payment);
    const result = await tick(["payment-1", "payment-1", "payment-replay"]);
    assert.equal(result.outcome, "success");
    let summary = await totals();
    assert.equal(summary.wallets.find(wallet => wallet.id === pay.id)?.balanceIdr, "175000");
    assert.equal(summary.totals.expensesIdr, "26000");
    assert.equal(summary.budget?.remainingBudgetIdr, "1974000");
    assert.equal(sql(`select count(*) from private.notifications n join public.transaction_sources s on s.user_id=n.user_id
      join public.transactions t on t.id=s.transaction_id and t.group_id=n.subject_id
      where n.user_id='${owner.id}' and n.kind='TRANSACTION_IMPORTED' and n.detail_idr='25000' and s.message_id='payment-1'`), "1");
    add("payment-2", "SHOPEEPAY", { ...payment, ref: "payment-2" });
    await tick(["payment-2"]);
    summary = await totals();
    assert.equal(summary.totals.expensesIdr, "51000");
    add("changed-reference", "SHOPEEPAY", { ...payment, gross: "11000" });
    await tick(["changed-reference"]);
    assert.equal((await find("provider_reference_conflict")).provider, "SHOPEEPAY");
    assert.equal((await totals()).totals.expensesIdr, "51000");
  });

  await t.test("E/F: manual duplicate review, unsupported formats, pre-opening cutoff and explicit merge", async () => {
    const manual = await command<{ id: string }>("transaction.create", {
      transaction: { type: "EXPENSE", walletId: pay.id, amountIdr: "5900", effectiveAt: at, description: "Manual uji" },
    });
    add("manual-possible", "SHOPEEPAY", { ...payment, ref: "manual-possible", gross: "5900" });
    add("unknown", "BCA", null);
    add("pre-opening", "BCA", { ...payment, ref: "early", date: "2024-01-02T00:00:00Z" });
    await tick(["manual-possible", "unknown", "pre-opening"]);
    const potential = await find("potential_duplicate");
    assert.ok(potential);
    assert.ok(await find("opening_cutoff"));
    await assert.rejects(review(potential.id, { action: "link", transactionId: randomUUID() }), /not_found/);
    await review(potential.id, { action: "link", transactionId: manual.id });
    const linked = await rpc<{ origin: string; providers: string[] }>("ledger_read", { view_name: "transaction", parameters: { id: manual.id } });
    assert.equal(linked.origin, "MANUAL");
    assert.deepEqual(linked.providers, ["SHOPEEPAY"]);
    const unknown = await find("unsupported_format");
    assert.deepEqual(Object.keys(unknown.details).sort(), ["receivedAt", "walletId"]);
    const before = (await totals()).totals.expensesIdr;
    await review(unknown.id, { action: "ignore", reason: "irrelevant" });
    await tick(["unknown", "manual-possible"]);
    assert.equal((await totals()).totals.expensesIdr, before);
    add("lookalike", "SHOPEEPAY", payment);
    await tick(["lookalike"], transport, false);
    assert.ok(await find("unsupported_format"));
    assert.equal((await totals()).totals.expensesIdr, before);
  });

  await t.test("unrelated equal transfers remain pending; either leg can arrive first; reversal preserves adjudication", async () => {
    const start = (await totals()).totals.expensesIdr;
    add("incoming-first", "SHOPEEPAY", { ...incoming, gross: "227000", ref: "pay-2", pair: "second" });
    // An otherwise valid, unrelated leg has no stated fee.
    add("unrelated-out", "BCA", { classification: "internal_transfer", direction: "OUT", gross: "227000", ref: "unrelated", pair: "different" });
    await tick(["incoming-first", "unrelated-out"]);
    assert.equal((await queue()).filter(item => item.reason === "unmatched_transfer").length, 2);
    add("outgoing-second", "BCA", { ...outgoing, gross: "228000", ref: "bca-2", pair: "second" });
    await tick(["outgoing-second"]);
    assert.equal(BigInt((await totals()).totals.expensesIdr), BigInt(start) + 1000n);
    const transferId = sql(`select transaction_id from public.transaction_sources where user_id='${owner.id}' and message_id='outgoing-second'`);
    const corrected = await command<{ id: string }>("transaction.correct", { id: transferId,
      transaction: { type: "TRANSFER", walletId: bca.id, toWalletId: pay.id, amountIdr: "227000", effectiveAt: at }, feeDisposition: "retain",
    });
    const replacement = await rpc<{ origin: string; providers: string[] }>("ledger_read",
      { view_name: "transaction", parameters: { id: corrected.id } });
    assert.equal(replacement.origin, "GMAIL");
    assert.deepEqual([...replacement.providers].sort(), ["BCA", "SHOPEEPAY"]);
    await command("transaction.reverse", { id: corrected.id, feeDisposition: "reverse" });
    await tick(["outgoing-second", "incoming-first"]);
    assert.equal((await totals()).totals.expensesIdr, start);
  });

  await t.test("one HTML myBCA notification can be confirmed as a transfer without a second email", async () => {
    const before = await totals();
    const mail = fixtureMail("bca-top-up-screenshot-format", "BCA", null);
    mail.payload.parts = [{ mimeType: "text/html", body: { data: Buffer.from(bcaTopUpHtml).toString("base64url") } }];
    mailbox.set(mail.id, mail);
    await tick([mail.id], transport, false);

    const pending = await find("unverified_format");
    assert.equal(pending.provider, "BCA");
    assert.equal(pending.details.amountIdr, "75000");
    assert.equal(pending.details.effectiveAt, undefined);
    assert.deepEqual((await totals()).totals, before.totals);
    const { transactionId } = await review(pending.id, { action: "confirm", bundle: {
      transaction: { type: "TRANSFER", walletId: bca.id, toWalletId: pay.id, amountIdr: pending.details.amountIdr, effectiveAt: at },
    } });
    assert.ok(transactionId);
    await tick([mail.id], transport, false);

    const after = await totals();
    assert.deepEqual(after.totals, before.totals);
    const balance = (summary: typeof before, walletId: string) => BigInt(summary.wallets.find(wallet => wallet.id === walletId)!.balanceIdr);
    assert.equal(balance(after, bca.id), balance(before, bca.id) - 75000n);
    assert.equal(balance(after, pay.id), balance(before, pay.id) + 75000n);
  });

  await t.test("retry enriches existing unsupported myBCA reviews and confirmed QRIS posts only once", async () => {
    const before = (await totals()).totals;
    const ids = ["bca-retry-transfer", "bca-retry-qris"];
    for (const id of ids) add(id, "BCA", null);
    await tick(ids, transport, false);
    const findSource = (id: string) => sql(`select id from public.transaction_sources where user_id='${owner.id}' and message_id='${id}'`);
    const [transferId, qrisId] = ids.map(findSource);
    const initial = await queue();
    for (const id of [transferId, qrisId]) {
      assert.equal(initial.find(item => item.id === id)?.reason, "unsupported_format");
      await review(id, { action: "retry" });
    }
    for (const [index, html] of [bcaTransferHtml, bcaQrisHtml].entries()) {
      const mail = mailbox.get(ids[index])!;
      mail.payload.parts = [{ mimeType: "text/html", body: { data: Buffer.from(html).toString("base64url") } }];
    }

    await tick([], transport, false);
    const refreshed = await queue();
    const transfer = refreshed.find(item => item.id === transferId)!;
    const qris = refreshed.find(item => item.id === qrisId)!;
    assert.equal(transfer.reason, "unverified_format");
    assert.equal(transfer.details.classification, "outgoing_transfer");
    assert.equal(transfer.details.amountIdr, "21000");
    assert.equal(qris.reason, "unverified_format");
    assert.equal(qris.details.classification, "merchant_payment");
    assert.equal(qris.details.amountIdr, "27500");
    assert.equal(qris.details.effectiveAt, undefined);
    assert.deepEqual((await totals()).totals, before);

    const result = await review(qrisId, { action: "confirm", bundle: { transaction: {
      type: "EXPENSE", walletId: bca.id, amountIdr: qris.details.amountIdr, effectiveAt: at,
      description: qris.details.counterparty,
    } } });
    assert.ok(result.transactionId);
    await tick(ids, transport, false);
    const after = (await totals()).totals;
    assert.equal(BigInt(after.expensesIdr), BigInt(before.expensesIdr) + 27500n);
    assert.equal(BigInt(after.netWorthIdr), BigInt(before.netWorthIdr) - 27500n);
    assert.equal(BigInt(after.spendableIdr), BigInt(before.spendableIdr) - 27500n);
    assert.equal((await queue()).find(item => item.id === transferId)?.reason, "unverified_format");
  });

  await t.test("an interrupted cursor write replays durable imports and concurrent manual review is one posting", async () => {
    add("before-crash", "SHOPEEPAY", { ...payment, gross: "4000", ref: "before-crash" });
    add("after-crash", "BCA", null);
    currentIds = ["before-crash", "after-crash"];
    allowRun();
    const start = (await totals()).totals.expensesIdr;
    const interrupted: typeof worker = async (operation, actor, payload) => {
      if (operation === "checkpoint" && "cursor" in (payload ?? {})) {
        const cursor = (payload as { cursor: { done?: string[] } }).cursor;
        if (cursor.done?.includes("before-crash")) throw new Error("simulated checkpoint outage");
      }
      return worker(operation, actor, payload);
    };
    assert.equal((await runSync(interrupted, env, null, "cron", { transport: async () => transport, adapters: fixtureAdapters })).outcome, "failed");
    assert.equal(BigInt((await totals()).totals.expensesIdr), BigInt(start) + 4000n);
    await tick(currentIds);
    assert.equal(BigInt((await totals()).totals.expensesIdr), BigInt(start) + 4000n);
    const candidate = (await queue()).filter(item => item.reason === "unsupported_format" && item.provider === "BCA").at(0)!;
    const bundle = { transaction: { type: "EXPENSE", walletId: bca.id, amountIdr: "700", effectiveAt: at, description: "Uji konfirmasi" } };
    const resolved = await Promise.all([
      review(candidate.id, { action: "confirm", bundle }),
      review(candidate.id, { action: "confirm", bundle }),
    ]);
    assert.equal(resolved[0].transactionId, resolved[1].transactionId);
    assert.equal(BigInt((await totals()).totals.expensesIdr), BigInt(start) + 4700n);
  });

  await t.test("expired checkpoints show a gap, invalid page tokens replay, rate limits back off and expired grants suspend work", async () => {
    const expiredHistory = { ...transport, history: async () => { throw new GoogleError("not_found", 404); } };
    assert.equal((await tick([], expiredHistory)).outcome, "partial");
    assert.equal((await status()).phase, "recovery");
    assert.ok((await status()).gapFrom);
    latePage = "bad-page";
    await tick([]);
    latePage = null;
    const invalidPage = { ...transport, search: async () => { throw new GoogleError("invalid_request", 400); } };
    assert.equal((await tick([], invalidPage)).outcome, "partial");
    assert.ok((await status()).gapFrom);
    await tick([]);
    await tick([]);
    assert.equal((await status()).gapFrom, null);
    const limited = { ...transport, history: async () => { throw new GoogleError("rate_limit", 429, 240); } };
    assert.equal((await tick([], limited)).outcome, "failed");
    assert.ok(Date.parse((await status()).nextDueAt!) > Date.now() + 200_000);
    assert.equal((await work<{ outcome: string }>("claim", { trigger: "manual" })).outcome, "throttled");
    assert.equal(sql(`select count(*) from private.notifications where user_id='${owner.id}' and kind='SYNC_FAILED'`), "1");
    assert.equal((await tick([], limited)).outcome, "failed");
    assert.equal(sql(`select count(*) from private.notifications where user_id='${owner.id}' and kind='SYNC_FAILED'`), "1");
    allowRun();
    const revoked = { ...transport, history: async () => { throw new GoogleError("reauthorize", 401); } };
    assert.equal((await tick([], revoked)).outcome, "expired");
    assert.equal((await status()).state, "expired");
    assert.equal(sql(`select count(*) from private.notifications where user_id='${owner.id}' and kind='GMAIL_REAUTHORIZATION_REQUIRED'`), "1");
    assert.equal((await work<{ outcome: string }>("claim", { trigger: "manual" })).outcome, "not_connected");
  });

  await t.test("leases serialize concurrent sync; expired leases and disconnect fence writes", async () => {
    const reconnect = await oauthTake("reconnect-state");
    await work("oauth_finish", { generation: reconnect.generation, attempt: reconnect.attempt, subject: "test-mailbox",
      email: "gmail-owner@example.invalid", credential: reconnect.credential });
    allowRun();
    const claims = await Promise.all([
      work<{ outcome: string; lease: string; generation: string }>("claim", { trigger: "cron" }),
      work<{ outcome: string; lease: string; generation: string }>("claim", { trigger: "cron" }),
    ]);
    assert.deepEqual(claims.map(result => result.outcome).sort(), ["active", "claimed"]);
    const original = claims.find(result => result.outcome === "claimed")!;
    sql(`update private.gmail_connections set lease_until=now()-interval '1 second' where user_id='${owner.id}'`);
    const successor = await work<{ outcome: string; lease: string; generation: string }>("claim", { trigger: "cron" });
    assert.equal(successor.outcome, "claimed");
    await assert.rejects(work("checkpoint", { ...original, cursor: {} }), /stale_lease/);
    const inFlight = await oauthTake("disconnect-race");
    const drop = await work<{ generation: string }>("disconnect_begin");
    await assert.rejects(work("oauth_start", { digest: "blocked", proof: "fixture" }), /connection_busy/);
    await assert.rejects(work("checkpoint", { ...successor, cursor: {} }), /stale_lease/);
    await work("disconnect_finish", drop);
    await assert.rejects(work("oauth_finish", inFlight), /invalid_state/);
    assert.equal((await status()).state, "disconnected");
    assert.equal(sql(`select count(*) from private.gmail_connections where user_id='${owner.id}' and credential is not null`), "0");
  });
});
