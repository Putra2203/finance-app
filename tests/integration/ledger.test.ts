import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { localSupabase } from "../fixtures/supabase";

test("M1 financial commands, exact postings and ownership in real Supabase", async (t) => {
  const { anonymous, provision, sql } = localSupabase();
  const owner = await provision("Pemilik Uji");
  t.after(owner.remove);
  const outsider = await provision();
  t.after(outsider.remove);
  const client = anonymous();
  const other = anonymous();
  assert.ifError((await client.auth.signInWithPassword(owner)).error);
  assert.ifError((await other.auth.signInWithPassword(outsider)).error);

  const base = Date.now() - 8 * 86_400_000;
  const at = (minute: number) => new Date(base + minute * 60_000).toISOString();
  const write = (operation: string, payload: object, key = randomUUID() as string) =>
    client.rpc("ledger_command", { operation, command_key: key, payload });
  const doWrite = async (operation: string, payload: object, key?: string) => {
    const result = await write(operation, payload, key);
    assert.ifError(result.error);
    return result.data;
  };
  const read = async (view_name: string, parameters: object = {}) => {
    const result = await client.rpc("ledger_read", { view_name, parameters });
    assert.ifError(result.error);
    return result.data;
  };
  const balance = async (id: string) => (await read("wallet", { id })).balanceIdr;
  const draft = (walletId: string, type: string, amountIdr: string, minute: number, more = {}) =>
    ({ walletId, type, amountIdr, effectiveAt: at(minute), ...more });
  const post = (transaction: object, fee?: object) => doWrite("transaction.create", { transaction, ...(fee ? { fee } : {}) });
  const archive = (id: string) => doWrite("wallet.archive", { id });
  const totals = () => read("summary");
  const rejection = async (operation: string, payload: object, expected: string, key?: string) => {
    const { error } = await write(operation, payload, key);
    assert.equal(error?.message, expected);
  };
  const created = await doWrite("wallet.openings", { openingWallets: [
    { name: "BCA", type: "BANK", opening: { amountIdr: "6000000", observedAt: at(0) } },
    { name: "ShopeePay", type: "E_WALLET", opening: { amountIdr: "0", observedAt: at(1) } },
  ] }, "owner-opening-confirmation");

  const [bank, pay] = created.walletIds as [string, string];
  const food = (await doWrite("category.create", { name: "Makanan", kind: "EXPENSE" })).id;
  const salary = (await doWrite("category.create", { name: "Gaji", kind: "INCOME" })).id;
  let foodPostingId: string;
  let transferId: string;
  let bundledId: string;

  await t.test("opening cutoff and required scenarios A, B, C", async () => {
    assert.deepEqual(await doWrite("wallet.openings", { openingWallets: [
      { name: "BCA", type: "BANK", opening: { amountIdr: "6000000", observedAt: at(0) } },
      { name: "ShopeePay", type: "E_WALLET", opening: { amountIdr: "0", observedAt: at(1) } },
    ] }, "owner-opening-confirmation"), created);
    const initial = await totals();
    assert.equal(initial.incomeIdr, "0");
    assert.equal(initial.expensesIdr, "0");
    assert.equal(initial.netWorthIdr, "6000000");
    await rejection("transaction.create", { transaction: draft(bank,"TRANSFER","200000",1,{ toWalletId: pay }) }, "opening_cutoff");
    const transfer = draft(bank, "TRANSFER", "200000", 2, { toWalletId: pay });
    transferId = (await post(transfer)).id;
    assert.equal(await balance(bank), "5800000");
    assert.equal(await balance(pay), "200000");
    assert.deepEqual(await totals(), initial);

    await post(draft(bank, "FEE", "1000", 3));
    assert.equal(await balance(bank), "5799000");
    assert.equal(await balance(pay), "200000");
    let summary = await totals();
    assert.equal(summary.assetsIdr, "5999000");
    assert.equal(summary.expensesIdr, "1000");

    foodPostingId = (await post(draft(pay,"EXPENSE","25000",4,{ categoryId: food, description: "Warung Uji", note: "makan siang" }))).id;
    assert.equal(await balance(bank), "5799000");
    assert.equal(await balance(pay), "175000");
    summary = await totals();
    assert.equal(summary.assetsIdr, "5974000");
    assert.equal(summary.netWorthIdr, "5974000");
    assert.equal(summary.expensesIdr, "26000");
    assert.equal(summary.incomeIdr, "0");
    assert.equal(summary.netCashFlowIdr, "-26000");
    const localDay = new Date(Date.parse(at(4)) + 7 * 3_600_000).toISOString().slice(0, 10);
    const filtered = await read("transactions", { walletId: pay, categoryId: food, type: "EXPENSE",
      search: "makan siang", from: localDay, to: localDay });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].origin, "MANUAL");
    assert.equal((await read("transaction", { id: transferId })).toWalletId, pay);
  });

  await t.test("income, refund, protected cash, liabilities and exact amounts", async () => {
    await post(draft(bank,"INCOME","50000",5,{ categoryId: salary }));
    await post(draft(pay,"REFUND","5000",6,{ categoryId: food }));
    const debt = (await doWrite("wallet.create", { name: "Utang", type: "LIABILITY",
      opening: { amountIdr: "20000", observedAt: at(0) } })).id;
    await post(draft(debt,"ADJUSTMENT","-2000",7));
    const savings = (await doWrite("wallet.create", { name: "Tabungan", type: "SAVINGS", protected: true,
      opening: { amountIdr: "100000", observedAt: at(0) } })).id;
    await post(draft(savings,"ADJUSTMENT","25000",8));
    const x = await totals();
    assert.equal(x.assetsIdr, "6154000");
    assert.equal(x.liabilitiesIdr, "18000");
    assert.equal(x.netWorthIdr, "6136000");
    assert.equal(x.incomeIdr, "50000");
    assert.equal(x.expensesIdr, "21000");
    assert.equal(x.netCashFlowIdr, "29000");
    assert.equal(x.protectedIdr, "125000");
    assert.equal(x.spendableIdr, "6029000");

    const exact = (await doWrite("wallet.create", { name: "Presisi", type: "INVESTMENT",
      opening: { amountIdr: "9223372036854775807", observedAt: at(9) } })).id;
    await post(draft(exact,"ADJUSTMENT","9007199254740993",10));
    assert.equal(await balance(exact), "9232379236109516800");
    assert.equal((await totals()).assetsIdr, "9232379236115670800");
    const failure = await write("transaction.create", { transaction: draft(exact,"ADJUSTMENT","9223372036854775808",11) });
    assert.equal(failure.error?.code, "22003");

    await post(draft(debt,"EXPENSE","100",11));
    const creditSpending = await totals();
    assert.equal(creditSpending.liabilitiesIdr, "18100");
    assert.equal(creditSpending.expensesIdr, "21100");
    assert.equal(creditSpending.netCashFlowIdr, "29000");
  });

  await t.test("duplicate retries and concurrent posts preserve atomic balances", async () => {
    const before = await balance(bank);
    const payload = { transaction: draft(bank,"TRANSFER","10000",12,{ toWalletId: pay }), fee: { amountIdr: "100" } };
    const sameKey = "same-transfer";
    const [first, second] = await Promise.all([doWrite("transaction.create",payload,sameKey), doWrite("transaction.create",payload,sameKey)]);
    assert.deepEqual(first, second);
    bundledId = first.id;
    assert.equal(await balance(bank), (BigInt(before) - 10_100n).toString());
    assert.equal((await read("transaction", { id: first.feeId })).type, "FEE");
    assert.equal((await read("transaction", { id: first.id })).activeFeeId, first.feeId);
    await rejection("transaction.create", { ...payload, fee: { amountIdr: "200" } }, "idempotency_conflict", sameKey);

    const beforeFailed = await totals();
    const counts = sql("select count(*) from public.transactions");
    await rejection("transaction.create", { ...payload, fee: { amountIdr: "100", categoryId: salary } }, "invalid_category", "failed-transfer");
    assert.equal(sql("select count(*) from public.transactions"), counts);
    assert.equal(sql("select count(*) from public.command_keys where key = 'failed-transfer'"), "0");
    assert.deepEqual(await totals(), beforeFailed);

    const current = await balance(pay);
    await Promise.all([
      post(draft(bank, "TRANSFER", "7", 13, { toWalletId: pay })),
      post(draft(bank, "TRANSFER", "11", 13, { toWalletId: pay })),
    ]);
    assert.equal(await balance(pay), (BigInt(current) + 18n).toString());
  });

  await t.test("correction, explicit fee disposition and backdated reversal", async () => {
    const original = await read("transaction", { id: bundledId });
    const history = await read("summary", { asOf: at(12) });
    const correctedDraft = draft(bank, "TRANSFER", "8000", 14, { toWalletId: pay });
    await rejection("transaction.correct", { id: bundledId, transaction: correctedDraft }, "fee_disposition");
    const correction = await doWrite("transaction.correct", {
      id: bundledId, transaction: correctedDraft, feeDisposition: "replace", fee: { amountIdr: "300" },
    });
    const newHistory = await read("summary", { asOf: at(12) });
    assert.equal(BigInt(history.expensesIdr) - BigInt(newHistory.expensesIdr), 100n);
    const undone = await read("transaction", { id: correction.reversalId });
    assert.equal(undone.reversesId, original.id);
    assert.equal(undone.effectiveAt, original.effectiveAt);
    assert.equal((await read("transaction", { id: correction.id })).replacesId, original.id);
    const reversed = await doWrite("transaction.reverse", { id: correction.id, feeDisposition: "reverse" }, "repeat-reversal");
    assert.deepEqual(await doWrite("transaction.reverse", { id: correction.id, feeDisposition: "reverse" }, "repeat-reversal"), reversed);
    await rejection("transaction.reverse", { id: correction.id }, "already_reversed");
    await doWrite("category.update", { id: food, archive: true });
    const previousExpense = await doWrite("transaction.correct", {
      id: foodPostingId, transaction: draft(pay,"EXPENSE","25000",4,{ categoryId: food, description: "Warung Uji" }),
    });
    assert.equal((await read("transaction", { id: previousExpense.id })).categoryId, food);
    await rejection("transaction.create", { transaction: draft(pay,"EXPENSE","25000",4,{ categoryId: food }) }, "invalid_category");

    const further = await doWrite("transaction.reverse", { id: transferId });
    assert.equal((await read("transaction", { id: further.reversalId })).reversesId, transferId);
  });

  await t.test("reconciliation recomputes observed history, is replay-safe and preserves archive history", async () => {
    const sno = await doWrite("reconciliation.compare", { id: pay, observedAt: at(20), observedIdr: "0" });
    await post(draft(pay, "ADJUSTMENT", "10", 19));
    await rejection("reconciliation.adjust", { id: pay, observationId: sno.id }, "stale_reconciliation");
    const checked = await doWrite("reconciliation.compare", { id: pay, observedAt: at(20), observedIdr: "0" });
    assert.equal(checked.discrepancyIdr, (-BigInt(await balance(pay))).toString());
    const adjusted = await doWrite("reconciliation.adjust", { id: pay, observationId: checked.id });
    assert.ok(adjusted.adjustmentId);
    assert.equal((await doWrite("reconciliation.adjust", { id: pay, observationId: checked.id })).adjustmentId, adjusted.adjustmentId);
    assert.equal(await balance(pay), "0");
    const beforeArchive = await totals();
    await archive(pay);
    await rejection("wallet.archive", { id: bank }, "wallet_has_balance");
    await rejection("transaction.create", { transaction: draft(pay, "EXPENSE", "1", 21) }, "wallet_archived");
    assert.ok((await read("wallet", { id: pay })).archivedAt);
    assert.ok((await read("transactions", { walletId: pay })).length > 4);
    assert.equal((await read("reconciliations", { id: pay })).length, 2);
    assert.deepEqual(await totals(), beforeArchive);
  });

  await t.test("header-only inserts, unbalanced and balanced wrong-shape postings cannot commit", () => {
    const fixture = sql(`select (array_agg(id))[1] from public.transactions where user_id = '${owner.id}'`);
    const accounts = sql(`select account_id from public.ledger_entries where transaction_id = '${fixture}' order by account_id`).split("\n");
    const before = sql("select count(*) from public.transactions");
    for (const amounts of [[], [1, -2], [2, -2]]) {
      const target = randomUUID();
      const entries = amounts.map((amount, i) => `('${owner.id}','${target}','${accounts[i]}',${amount})`).join(",");
      assert.throws(() => sql(`begin;
        insert into public.transactions(id,user_id,group_id,type,wallet_id,amount_idr,effective_at)
        values ('${target}','${owner.id}','${target}','EXPENSE','${bank}',1,'${at(22)}');
        ${entries ? "insert into public.ledger_entries (user_id,transaction_id,account_id,amount_idr) values " + entries + ";" : ""}
        commit;`), /invalid_postings/);
    }
    assert.equal(sql("select count(*) from public.transactions"), before);
  });

  await t.test("direct Data API access and non-owner, stale and bogus resources are denied", async () => {
    assert.equal(sql("select count(*) from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity and relname in ('wallets','transactions','ledger_entries','categories','ledger_accounts','transaction_sources','command_keys','wallet_reconciliations')"), "8");
    for (const table of ["wallets","transactions","ledger_entries","categories","ledger_accounts","transaction_sources","command_keys","wallet_reconciliations"]) {
      assert.ok((await client.from(table).select("*")).error);
      assert.ok((await client.from(table).insert({ user_id: owner.id })).error);
    }
    for (const [view_name, id] of [["wallet", bank], ["transaction", transferId]]) {
      const stolen = await other.rpc("ledger_read", { view_name, parameters: { id } });
      assert.equal(stolen.error?.code, "42501");
      const bogus = await client.rpc("ledger_read", { view_name, parameters: { id: randomUUID() } });
      assert.equal(bogus.error?.code, "P0002");
    }
    assert.ok((await anonymous().rpc("ledger_read", { view_name: "summary" })).error);
    assert.equal((await other.rpc("ledger_command", { operation: "wallet.archive", command_key: "other", payload: { id: bank } })).error?.code, "42501");
    sql(`update public.profiles set state = 'disabled' where user_id = '${owner.id}'`);
    assert.equal((await client.rpc("ledger_read", { view_name: "summary" })).error?.code, "42501");
  });
});
