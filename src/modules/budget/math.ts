const dayMs = 86_400_000;
export const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * dayMs).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / dayMs;

function monthDate(day: string, shift: number, wanted: number) {
  const [year, month] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + shift, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + shift, Math.min(wanted, last))).toISOString().slice(0, 10);
}

export function cycleBounds(on: string, payday?: number | null, since?: string | null) {
  const day = payday ?? 1;
  const offset = on < monthDate(on, 0, day) ? -1 : 0;
  const natural = monthDate(on, offset, day);
  const start = since && since > natural && since <= on ? since : natural;
  const end = monthDate(on, offset + 1, day);
  return { start, end, days: daysBetween(start, end), daysLeft: daysBetween(on, end) };
}

export const nextPayday = (on: string, payday: number | null) =>
  payday === null ? null : cycleBounds(on, payday).daysLeft;

const max = (a: bigint, b: bigint) => a > b ? a : b;
export const min = (a: bigint, b: bigint) => a < b ? a : b;
export const nonnegative = (a: bigint) => max(a, 0n);

export function dailyAllowance(cash: bigint, budget: bigint, cashToday: bigint, budgetToday: bigint, daysLeft: number, threshold = 100) {
  const ceiling = (headroom: bigint, today: bigint) => {
    const spent = nonnegative(today);
    const base = daysLeft > 0 && headroom >= 0n ? (headroom + spent) / BigInt(daysLeft) : 0n;
    return {
      recommended: nonnegative(min(headroom, base)),
      remaining: nonnegative(min(headroom, base - spent)),
      exceeded: spent > base,
      thresholdReached: spent > 0n && base > 0n && spent * 100n >= base * BigInt(threshold),
    };
  };
  const available = ceiling(cash, cashToday);
  const cap = ceiling(budget, budgetToday);
  return { recommended: min(available.recommended, cap.recommended), remaining: min(available.remaining, cap.remaining),
    cashDeficit: nonnegative(-cash), budgetDeficit: nonnegative(-budget), exceeded: available.exceeded || cap.exceeded,
    thresholdReached: available.thresholdReached || cap.thresholdReached };
}

export type DailyFact = { day: string; categoryId: string | null; incomeIdr: string; expenseIdr: string; cashExpenseIdr: string; cashFlowIdr: string };
export function sumFacts(facts: DailyFact[]) {
  return facts.reduce((total, row) => ({
    income: total.income + BigInt(row.incomeIdr), expense: total.expense + BigInt(row.expenseIdr),
    cashExpense: total.cashExpense + BigInt(row.cashExpenseIdr), cashFlow: total.cashFlow + BigInt(row.cashFlowIdr),
  }), { income: 0n, expense: 0n, cashExpense: 0n, cashFlow: 0n });
}
export function percent(amount: bigint, total: bigint) {
  return total > 0n ? (amount * 100n / total).toString() : null;
}
export function monthStarts(on: string, count = 6) {
  return Array.from({ length: count }, (_, index) => monthDate(on, index + 1 - count, 1));
}
