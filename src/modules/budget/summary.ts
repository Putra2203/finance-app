import type { Transaction, Wallet, WalletList } from "@/modules/ledger/domain/contracts";
import type { PolicyInput } from "./contracts";
import { addDays, cycleBounds, dailyAllowance, min, monthStarts, nextPayday, nonnegative, percent, sumFacts, type DailyFact } from "./math";

export type Policy = PolicyInput & { id: string; effectiveOn: string; cycleSince: string | null; payday: number | null };
type Reservation = { id: string; name: string; dueOn: string; createdOn: string; cancelledOn: string | null;
  amountIdr: string; budgetIncluded: boolean; paymentId: string | null; matchedId: string | null;
  paymentDay: string | null; paymentCategoryId: string | null; paymentAmountIdr: string | null; paymentFromCash: boolean;
  paymentLinkedOn: string | null };

export type Snapshot = {
  on: string; today: string; locale: string; payday: number | null; draftCapIdr: string; draftTransportIdr: string;
  totals: WalletList["totals"]; wallets: Wallet[]; recent: Transaction[]; policies: Policy[]; days: DailyFact[];
  categories: { id: string; name: string; archivedAt: string | null }[];
  reservations: Reservation[]; netWorthHistory: { day: string; netWorthIdr: string }[];
};

export function summarize(snapshot: Snapshot) {
  const { on, totals, policies, days, reservations, categories } = snapshot;
  function policyAt(day: string) {
    return policies.find((policy) => policy.effectiveOn <= day);
  }
  function bounds(policy: Policy, day: string) {
    return cycleBounds(day, policy.cycle === "payday" ? policy.payday : 1, policy.cycleSince);
  }
  const knownMonths = monthStarts(on);
  const monthly = knownMonths.flatMap((day, i) => {
    const facts = days.filter((fact) => fact.day >= day && (!knownMonths[i + 1] || fact.day < knownMonths[i + 1]));
    if (!facts.some((fact) => fact.expenseIdr !== "0" || fact.incomeIdr !== "0")) return [];
    const month = sumFacts(facts);
    return [{ day, incomeIdr: month.income.toString(), expenseIdr: month.expense.toString(), cashFlowIdr: month.cashFlow.toString() }];
  });
  const activeFor = (r: Reservation, day: string) => r.createdOn <= day && (!r.cancelledOn || r.cancelledOn > day);
  const paid = (r: Reservation, through: string) => r.paymentDay && r.paymentDay <= through &&
    r.paymentLinkedOn && r.paymentLinkedOn <= on && r.paymentAmountIdr
    ? min(BigInt(r.amountIdr), BigInt(r.paymentAmountIdr)) : 0n;

  function spend(start: string, through: string) {
    const base = days.filter((r) => r.day >= start && r.day <= through);
    const excluded = reservations.filter((r) => !r.budgetIncluded && r.paymentDay && r.paymentDay >= start &&
      (!r.cancelledOn || r.cancelledOn > r.paymentDay));
    return {
      facts: base,
      outside: excluded.reduce((sum, r) => sum + paid(r, through), 0n),
      excluded,
    };
  }
  function budgetSpent(start: string, through: string) {
    const usage = spend(start, through);
    return sumFacts(usage.facts).expense - usage.outside;
  }
  function period(policy: Policy, through: string) {
    const cycle = bounds(policy, through);
    const priorDay = addDays(cycle.start, -1);
    const prior = policyAt(priorDay);
    const carry = policy.rollover && prior
      ? nonnegative(BigInt(prior.limitIdr) - budgetSpent(bounds(prior, priorDay).start, priorDay))
      : 0n;
    return {
      ...cycle, carryIdr: carry.toString(), cap: BigInt(policy.limitIdr) + carry,
      spent: budgetSpent(cycle.start, through),
    };
  }

  const policy = policyAt(on);
  const month = cycleBounds(on);
  const monthSpend = spend(month.start, on);
  const categoryTotals = categories.map((c) => ({ ...c, spentIdr: sumFacts(monthSpend.facts.filter((f) => f.categoryId === c.id)).expense.toString() }));
  const previousPeriods = [];
  let priorDate = policy ? addDays(bounds(policy, on).start, -1) : on;
  for (let i = 0; policy && i < 12 && snapshot.today <= addDays(priorDate, 370); i++) {
    const prior = policyAt(priorDate);
    if (!prior) break;
    const result = period(prior, priorDate);
    previousPeriods.push({ on: priorDate, start: result.start, end: addDays(priorDate, 1),
      limitIdr: result.cap.toString(), spentIdr: result.spent.toString() });
    priorDate = addDays(result.start, -1);
  }

  const budget = policy ? (() => {
    const cycle = period(policy, on);
    const active = reservations.filter((r) => activeFor(r, on));
    const due = active.filter((r) => r.dueOn < cycle.end);
    const cashReserve = due.reduce((sum, r) => sum + BigInt(r.amountIdr) - paid(r, on), 0n);
    const budgetReserve = due.filter((r) => r.budgetIncluded).reduce((sum, r) => sum + BigInt(r.amountIdr) - paid(r, on), 0n);
    const budgetLeft = cycle.cap - cycle.spent;
    const cashHeadroom = BigInt(totals.spendableIdr) - cashReserve;
    const budgetHeadroom = budgetLeft - budgetReserve;
    const paidToday = due.filter((r) => r.paymentDay === on);
    const cashToday = sumFacts(days.filter((r) => r.day === on)).cashExpense -
      paidToday.filter((r) => r.paymentFromCash).reduce((sum, r) => sum + paid(r, on), 0n);
    const budgetToday = budgetSpent(on, on) -
      paidToday.filter((r) => r.budgetIncluded).reduce((sum, r) => sum + paid(r, on), 0n);
    const allowance = dailyAllowance(cashHeadroom, budgetHeadroom, cashToday, budgetToday, cycle.daysLeft, policy.dailyThreshold);
    const usage = spend(cycle.start, on);
    const groups = [...new Set([...categories.map((r) => r.id), null])].map((id) => {
      const used = sumFacts(usage.facts.filter((r) => r.categoryId === id)).expense -
        usage.excluded.filter((r) => r.paymentCategoryId === id).reduce((sum, r) => sum + paid(r, on), 0n);
      const cap = policy.categories.find((r) => r.categoryId === id)?.limitIdr;
      return { id, name: categories.find((r) => r.id === id)?.name ?? "Tanpa kategori",
        spentIdr: used.toString(), limitIdr: cap ?? null, utilization: cap ? percent(used, BigInt(cap)) : null };
    });
    const utilization = percent(cycle.spent, cycle.cap);
    const alerts: { id: string; text: string; danger: boolean }[] = [];
    const notificationSignals: { kind: string; key: string; detailIdr?: string }[] = [];
    const identity = policy.id + ":" + cycle.start;
    if (allowance.exceeded || allowance.thresholdReached) {
      alerts.push({ id: "daily", text: allowance.exceeded ? "Batas belanja harian terlampaui" : "Ambang belanja harian tercapai", danger: allowance.exceeded });
      notificationSignals.push({ kind: "DAILY_BUDGET_EXCEEDED", key: identity + ":" + on });
    }
    const monthlyExceeded = cycle.spent > cycle.cap;
    const monthlyThreshold = cycle.cap * BigInt(policy.monthlyThreshold);
    const monthlyWarning = cycle.spent * 100n >= monthlyThreshold;
    if (monthlyExceeded || monthlyWarning) {
      alerts.push({ id: "monthly", text: monthlyExceeded ? "Anggaran periode terlampaui" : "Ambang anggaran periode tercapai", danger: monthlyExceeded });
    }
    if (monthlyWarning) {
      notificationSignals.push({ kind: "MONTHLY_BUDGET_THRESHOLD", key: identity,
        detailIdr: ((monthlyThreshold + 99n) / 100n).toString() });
    }
    if (monthlyExceeded) {
      notificationSignals.push({ kind: "MONTHLY_BUDGET_EXCEEDED", key: identity });
    }
    for (const row of groups) {
      if (row.limitIdr && BigInt(row.spentIdr) * 100n >= BigInt(row.limitIdr) * BigInt(policy.categoryThreshold)) {
        alerts.push({ id: "category-" + row.id, text: row.name + ": ambang kategori tercapai", danger: BigInt(row.spentIdr) > BigInt(row.limitIdr) });
        if (row.id) notificationSignals.push({ kind: "CATEGORY_BUDGET_THRESHOLD", key: identity + ":" + row.id });
      }
    }
    if (cashHeadroom <= BigInt(policy.minimumCashIdr)) {
      alerts.push({ id: "cash", text: "Dana belanja tersedia rendah", danger: cashHeadroom <= 0n });
      notificationSignals.push({ kind: "LOW_SPENDABLE_BALANCE", key: identity + ":" + on });
    }
    const daily = [];
    const weekly: { day: string; spentIdr: string }[] = [];
    let cumulative = 0n;
    for (let i = 0, day = cycle.start; day <= on; i++, day = addDays(day, 1)) {
      const daySpend = budgetSpent(day, day);
      cumulative += daySpend;
      daily.push({ day, spentIdr: daySpend.toString(), cumulativeIdr: cumulative.toString(),
        paceIdr: (cycle.cap * BigInt(i + 1) / BigInt(cycle.days)).toString() });
      const index = Math.floor(i / 7);
      if (!weekly[index]) weekly[index] = { day, spentIdr: "0" };
      weekly[index].spentIdr = (BigInt(weekly[index].spentIdr) + daySpend).toString();
    }
    return {
      id: policy.id, policy, start: cycle.start, end: cycle.end, daysLeft: cycle.daysLeft, carryIdr: cycle.carryIdr,
      limitIdr: cycle.cap.toString(), spentIdr: cycle.spent.toString(), remainingBudgetIdr: budgetLeft.toString(),
      utilization, budgetHeadroomIdr: budgetHeadroom.toString(), cashHeadroomIdr: cashHeadroom.toString(),
      reservedCashIdr: cashReserve.toString(), reservedBudgetIdr: budgetReserve.toString(),
      recommendedIdr: allowance.recommended.toString(), todayRemainingIdr: allowance.remaining.toString(),
      cashDeficitIdr: allowance.cashDeficit.toString(), budgetDeficitIdr: allowance.budgetDeficit.toString(),
      groups, alerts, notificationSignals, daily, weekly, reservations: active.map((r) => ({
        id: r.id, name: r.name, dueOn: r.dueOn, amountIdr: r.amountIdr, paymentId: r.paymentId,
        matchedId: r.matchedId, budgetIncluded: r.budgetIncluded, outstandingIdr: (BigInt(r.amountIdr)-paid(r, on)).toString(),
      })),
    };
  })() : null;

  const savings = BigInt(totals.incomeIdr) - BigInt(totals.expensesIdr);
  return {
    on, today: snapshot.today, locale: snapshot.locale, totals, wallets: snapshot.wallets, recent: snapshot.recent,
    draftCapIdr: snapshot.draftCapIdr, draftTransportIdr: snapshot.draftTransportIdr, categories,
    investmentIdr: snapshot.wallets.filter((row) => row.type === "INVESTMENT").reduce((sum, row) => sum + BigInt(row.balanceIdr), 0n).toString(),
    savingsIdr: savings.toString(), savingRate: percent(savings, BigInt(totals.incomeIdr)),
    daysUntilPayday: nextPayday(on, snapshot.payday), payday: snapshot.payday,
    monthly, categoryTotals, netWorthHistory: snapshot.netWorthHistory, budget, previousPeriods,
  };
}
export type BudgetSummary = ReturnType<typeof summarize>;
