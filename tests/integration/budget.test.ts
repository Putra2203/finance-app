import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { localSupabase } from "../fixtures/supabase";
import { summarize, type Snapshot } from "../../src/modules/budget/summary";

test("M2 snapshot uses the real ledger, reservations and owner RLS", async (t) => {
  const { provision, anonymous, sql } = localSupabase();
  const owner = await provision("Pemilik Uji");
  t.after(owner.remove);
  const client = anonymous();
  assert.ifError((await client.auth.signInWithPassword(owner)).error);
  const rpc = async (name: string, options?: object) => {
    const result = await client.rpc(name, options);
    assert.ifError(result.error);
    return result.data;
  };
  const ledger = (operation: string, payload: object) => rpc("ledger_command", { operation, command_key: randomUUID(), payload });
  const budget = (operation: string, payload: object) => rpc("budget_command", { operation, command_key: randomUUID(), payload });
  const summary = async () => summarize(await rpc("budget_snapshot") as Snapshot);

  const openingAt = new Date(Date.now() - 86_400_000).toISOString();
  const bca = await ledger("wallet.create", { name: "BCA", type: "BANK", opening: { amountIdr: "2000000", observedAt: openingAt } });
  const pay = await ledger("wallet.create", { name: "ShopeePay", type: "E_WALLET" });
  const savings = await ledger("wallet.create", { name: "Tabungan", type: "SAVINGS", protected: true,
    opening: { amountIdr: "4000000", observedAt: openingAt } });
  const settings = { cycle: "calendar", limitIdr: "2000000", monthlyThreshold: 80,
    categoryThreshold: 80, dailyThreshold: 100, minimumCashIdr: "0", rollover: false, categories: [] };
  const policy = await budget("create", settings);
  const raw = await rpc("budget_snapshot") as Snapshot;
  assert.ok(raw.categories.some(({ name }) => name === "Transportasi"));

  const postingAt = sql(`select to_char(greatest(
    statement_timestamp()-interval '1 second',
    date_trunc('day',statement_timestamp() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
  ) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`);
  const post = (transaction: object) => ledger("transaction.create", {
    transaction: { effectiveAt: postingAt, ...transaction },
  });
  await t.test("C and E: internal transfer preserves spendable and budget; protection remains distinct", async () => {
    const before = await summary();
    assert.equal(before.totals.netWorthIdr, "6000000");
    assert.equal(before.totals.spendableIdr, "2000000");
    assert.equal(before.totals.protectedIdr, "4000000");
    await post({ type: "TRANSFER", walletId: bca.id, toWalletId: pay.id, amountIdr: "200000" });
    const after = await summary();
    assert.deepEqual(after.totals, before.totals);
    assert.equal(after.budget?.utilization, before.budget?.utilization);
    const wallets = await rpc("ledger_read", { view_name: "wallets" });
    assert.equal(after.totals.spendableIdr, wallets.totals.spendableIdr);
    assert.equal(after.totals.protectedIdr, wallets.totals.protectedIdr);
    await ledger("wallet.update", { id: savings.id, protected: false });
    assert.equal((await summary()).totals.spendableIdr, "6000000");
    await ledger("wallet.update", { id: savings.id, protected: true });
  });

  await t.test("D: expense lowers both ceilings once; refund credits the expense; liability expense only affects budget", async () => {
    await post({ type: "EXPENSE", walletId: pay.id, amountIdr: "25000" });
    const after = await summary();
    assert.equal(after.totals.expensesIdr, "25000");
    assert.equal(after.budget?.remainingBudgetIdr, "1975000");
    assert.equal(after.totals.spendableIdr, "1975000");
    await post({ type: "REFUND", walletId: pay.id, amountIdr: "5000" });
    const refund = await summary();
    assert.equal(refund.budget?.remainingBudgetIdr, "1980000");
    const loan = await ledger("wallet.create", { name: "Utang", type: "LIABILITY" });
    await post({ type: "EXPENSE", walletId: loan.id, amountIdr: "60000" });
    await ledger("wallet.create", { name: "Investasi", type: "INVESTMENT",
      opening: { amountIdr: "70000", observedAt: openingAt } });
    const liability = await summary();
    assert.equal(liability.totals.liabilitiesIdr, "60000");
    assert.equal(liability.investmentIdr, "70000");
    assert.equal(liability.totals.netWorthIdr, "5990000");
    assert.equal(liability.totals.spendableIdr, refund.totals.spendableIdr);
    assert.equal(liability.budget?.remainingBudgetIdr, "1920000");
    assert.equal(liability.totals.netCashFlowIdr, "-20000");
    assert.equal(liability.savingRate, null);
  });

  await t.test("a reserved payment leaves allowance unchanged and its reversal restores the obligation", async () => {
    const reserve = await budget("reserve", { id: policy.id, name: "Kewajiban uji",
      amountIdr: "200000", dueOn: raw.on, budgetIncluded: true });
    const before = await summary();
    const payment = await post({ type: "EXPENSE", walletId: bca.id, amountIdr: "200000" });
    await budget("reservation", { id: policy.id, reservationId: reserve.id, paymentId: payment.id });
    const after = await summary();
    assert.equal(after.budget?.reservedCashIdr, "0");
    assert.equal(after.budget?.budgetHeadroomIdr, before.budget?.budgetHeadroomIdr);
    assert.equal(after.budget?.cashHeadroomIdr, before.budget?.cashHeadroomIdr);
    assert.equal(after.budget?.todayRemainingIdr, before.budget?.todayRemainingIdr);
    const corrected = await ledger("transaction.correct", { id: payment.id,
      transaction: { type: "EXPENSE", walletId: bca.id, amountIdr: "200000", effectiveAt: postingAt } });
    assert.equal((await summary()).budget?.reservations[0].matchedId, corrected.id);
    await ledger("transaction.reverse", { id: corrected.id });
    assert.equal((await summary()).budget?.reservedCashIdr, "200000");
  });

  await t.test("Jakarta day and historical cutoff use the effective instant", async () => {
    const wallet = await ledger("wallet.create", { name: "Batas waktu uji", type: "CASH" });
    const boundary = Date.parse(raw.on + "T00:00:00+07:00");
    const previousDay = new Date(Date.parse(raw.on) - 86_400_000).toISOString().slice(0, 10);
    const earlier = await post({ type: "INCOME", walletId: wallet.id, amountIdr: "91",
      effectiveAt: new Date(boundary - 1).toISOString() });
    const atMidnight = await post({ type: "INCOME", walletId: wallet.id, amountIdr: "123",
      effectiveAt: new Date(boundary).toISOString() });
    const previous = await rpc("budget_snapshot", { requested_on: previousDay }) as Snapshot;
    assert.ok(previous.recent.some(({ id }) => id === earlier.id));
    assert.ok(previous.recent.every(({ id }) => id !== atMidnight.id));
    const today = await rpc("budget_snapshot") as Snapshot;
    assert.ok(today.days.some(({ day, incomeIdr }) => day === raw.on && incomeIdr === "123"));
  });

  await t.test("overspending is visible and unauthenticated or inactive owners are denied", async () => {
    await budget("update", { ...settings, id: policy.id, limitIdr: "1" });
    const report = await summary();
    assert.equal(report.budget?.todayRemainingIdr, "0");
    assert.ok(report.budget?.alerts.some(({ id, danger }) => id === "monthly" && danger));
    assert.ok((await anonymous().rpc("budget_snapshot")).error);
    const other = await provision();
    t.after(other.remove);
    const outsider = anonymous();
    assert.ifError((await outsider.auth.signInWithPassword(other)).error);
    assert.equal((await outsider.rpc("budget_snapshot")).error?.code, "42501");
    assert.equal((await outsider.rpc("budget_command", { operation: "update", command_key: randomUUID(),
      payload: { ...settings, id: policy.id } })).error?.code, "42501");
    for (const table of ["budgets", "budget_categories", "budget_reservations"]) assert.ok((await client.from(table).select("*")).error);
    assert.equal(sql("select count(*) from pg_class where relrowsecurity and relname in ('budgets','budget_categories','budget_reservations')"), "3");
  });
});
