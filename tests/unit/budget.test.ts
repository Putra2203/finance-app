import { describe, expect, it } from "vitest";
import { cycleBounds, dailyAllowance, nextPayday, percent } from "@/modules/budget/math";
import { summarize, type Snapshot } from "@/modules/budget/summary";

describe("M2 exact allowance", () => {
  it.each([
    [2_000_000n, 2_000_000n, 21, 95_238n],
    [1_800_000n, 1_800_000n, 21, 85_714n],
    [500_000n, 1_500_000n, 10, 50_000n],
    [0n, 150_000n, 10, 0n],
    [100_000n, -150_000n, 10, 0n],
    [9_007_199_254_740_993n, 9_007_199_254_740_999n, 2, 4_503_599_627_370_496n],
  ])("floors both ceilings independently (%s, %s, %d)", (cash, budget, days, expected) => {
    expect(dailyAllowance(cash, budget, 0n, 0n, days).remaining).toBe(expected);
  });
  it("adds today's unreserved spend back for pacing and subtracts it once", () => {
    expect(dailyAllowance(1_975_000n, 1_975_000n, 25_000n, 25_000n, 21).remaining).toBe(70_238n);
    expect(dailyAllowance(750n, 700n, 0n, 200n, 1).remaining).toBe(700n);
    expect(dailyAllowance(500n, 900n, 0n, 100n, 10).remaining).toBe(0n);
    expect(dailyAllowance(-20n, 100n, 0n, 0n, 1).cashDeficit).toBe(20n);
    expect(dailyAllowance(200n, -100n, 0n, 0n, 1).budgetDeficit).toBe(100n);
    expect(percent(12n, 0n)).toBeNull();
  });
});

describe("M2 cycle boundaries", () => {
  it.each([
    ["2024-02-29", 1, "2024-02-01", "2024-03-01", 1],
    ["2024-02-28", 31, "2024-01-31", "2024-02-29", 1],
    ["2023-02-28", 31, "2023-02-28", "2023-03-31", 31],
    ["2025-12-31", 31, "2025-12-31", "2026-01-31", 31],
    ["2025-12-31", 1, "2025-12-01", "2026-01-01", 1],
  ])("handles month and year boundaries on %s", (on, payday, start, end, left) => {
    expect(cycleBounds(on, payday)).toMatchObject({ start, end, daysLeft: left });
  });
  it("follows the next payday after a cycle starts", () => {
    expect(nextPayday("2024-02-29", 31)).toBe(31);
    expect(nextPayday("2024-02-29", null)).toBeNull();
  });
});

it("rolls over only the preceding base cap and handles refunds and category limits", () => {
  const fixture: Snapshot = {
    on: "2026-03-10", today: "2026-03-10", locale: "id-ID", payday: 25, draftCapIdr: "1000",
    draftTransportIdr: "0", wallets: [], recent: [], reservations: [], netWorthHistory: [],
    totals: { netWorthIdr: "2000", assetsIdr: "2000", liabilitiesIdr: "0", spendableIdr: "2000",
      protectedIdr: "0", incomeIdr: "0", expensesIdr: "90", netCashFlowIdr: "-90" },
    policies: [{ id: "budget", effectiveOn: "2026-01-01", cycleSince: null, cycle: "calendar", payday: null,
      limitIdr: "1000", rollover: true, monthlyThreshold: 80, categoryThreshold: 80, dailyThreshold: 100,
      minimumCashIdr: "0", categories: [{ categoryId: "a", limitIdr: "80" }, { categoryId: "b", limitIdr: "120" }] }],
    categories: [{ id: "a", name: "A", archivedAt: null }, { id: "b", name: "B", archivedAt: null }],
    days: [
      { day: "2026-02-01", categoryId: "a", expenseIdr: "400", cashExpenseIdr: "400", incomeIdr: "0", cashFlowIdr: "-400" },
      { day: "2026-03-01", categoryId: "a", expenseIdr: "100", cashExpenseIdr: "100", incomeIdr: "0", cashFlowIdr: "-100" },
      { day: "2026-03-10", categoryId: "a", expenseIdr: "-10", cashExpenseIdr: "-10", incomeIdr: "0", cashFlowIdr: "10" },
    ],
  };
  const report = summarize(fixture);
  expect(report.savingRate).toBeNull();
  expect(report.budget).toMatchObject({ carryIdr: "600", limitIdr: "1600", spentIdr: "90" });
  expect(report.budget?.groups.find((g) => g.id === "b")?.spentIdr).toBe("0");
  expect(report.budget?.alerts).toContainEqual(expect.objectContaining({ id: "category-a", danger: true }));
  expect(report.budget?.weekly.map((row) => row.spentIdr)).toEqual(["100", "-10"]);
  const february = summarize({ ...fixture, on: "2026-02-10" });
  expect(february.budget?.notificationSignals).toContainEqual({
    kind: "CATEGORY_BUDGET_THRESHOLD", key: "budget:2026-02-01:a",
  });
  expect(report.budget?.notificationSignals).toContainEqual({
    kind: "CATEGORY_BUDGET_THRESHOLD", key: "budget:2026-03-01:a",
  });
});
