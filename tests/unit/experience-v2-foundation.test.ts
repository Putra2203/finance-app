import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SkeletonBoundary, SkeletonSlot } from "@/lib/loading/skeleton";
import { NeutralRouteSkeleton } from "@/lib/loading/route-skeletons";
import {
  formatCompactIdr,
  formatDate,
  formatIdr,
  formatPercent,
  formatTime24,
} from "@/modules/account/settings/format";
import { dateLabel, money, transactionLabel, walletLabel } from "@/modules/ledger/domain/presentation";
import { shouldAnimateMoney } from "@/lib/motion/animated-money";
import { durations, springs } from "@/lib/motion/tokens";
import { DESTINATIONS, activeDestinationFor } from "@/components/shell/wallet-clasp-dock";
import { resolveWalletVariant, walletRoleLabel } from "@/modules/ledger/wallets/wallet-variant";
import { summarize, type Snapshot } from "@/modules/budget/summary";
import { transactionAmount } from "@/modules/ledger/domain/presentation";

describe("E1 formatting & English presentation", () => {
  it("formats IDR with dot grouping, no space after Rp, and full BigInt precision", () => {
    expect(formatIdr("6500000")).toBe("Rp6.500.000");
    expect(formatIdr("6500000", "en-US")).toBe("Rp6.500.000");
    expect(formatIdr("-42500")).toBe("−Rp42.500");
    expect(formatIdr("9007199254740993")).toBe("Rp9.007.199.254.740.993");
    expect(money("14500000", "en-GB", true)).toBe("+Rp14.500.000");
    expect(money("-42500", "en-GB", true)).toBe("−Rp42.500");
  });

  it("formats compact IDR consistently", () => {
    expect(formatCompactIdr("0")).toBe("Rp0");
    expect(formatCompactIdr("300000")).toBe("Rp300K");
    expect(formatCompactIdr("2800000")).toBe("Rp2.8M");
    expect(formatCompactIdr("100000000")).toBe("Rp100M");
    expect(formatCompactIdr("-1500000000")).toBe("−Rp1.5B");
  });

  it("formats English dates and 24-hour WIB times in Asia/Jakarta", () => {
    expect(formatDate("2026-12-14T01:12:00Z", "Asia/Jakarta")).toBe("14 Dec 2026");
    expect(formatTime24("2026-12-14T01:12:00Z", "Asia/Jakarta")).toBe("08:12");
    expect(dateLabel("2026-12-14T01:12:00Z", "Asia/Jakarta", "id-ID", true)).toBe("14 Dec 2026 · 08:12");
    expect(dateLabel("2026-12-14T01:12:00Z", "Asia/Jakarta", "id-ID", false)).toBe("14 Dec 2026");
  });

  it("formats percentages with dot decimal and exposes English domain labels", () => {
    expect(formatPercent(76.9)).toBe("76.9%");
    expect(formatPercent("89.0")).toBe("89.0%");
    expect(transactionLabel.EXPENSE).toBe("Expense");
    expect(transactionLabel.ADJUSTMENT).toBe("Adjustment");
    expect(walletLabel.BANK).toBe("Bank account");
    expect(walletLabel.LIABILITY).toBe("Liability");
  });
});

describe("E1 motion tokens & AnimatedMoney guards", () => {
  it("matches Direction B approved spring physics and timings", () => {
    expect(springs.snap).toMatchObject({ stiffness: 520, damping: 38 });
    expect(springs.smooth).toMatchObject({ stiffness: 220, damping: 27 });
    expect(springs.lively).toMatchObject({ stiffness: 260, damping: 18 });
    expect(springs.gentle).toMatchObject({ stiffness: 90, damping: 20 });
    expect(durations).toEqual({ micro: 0.12, short: 0.2, med: 0.32, long: 0.56 });
  });

  it("never animates from unknown/pending/masked/reduced-motion or unsafe integers", () => {
    expect(shouldAnimateMoney(null, "6500000", {})).toBe(false);
    expect(shouldAnimateMoney("6000000", "6500000", { pending: true })).toBe(false);
    expect(shouldAnimateMoney("6000000", "6500000", { masked: true })).toBe(false);
    expect(shouldAnimateMoney("6000000", "6500000", { reducedMotion: true })).toBe(false);
    expect(shouldAnimateMoney("6000000", "6000000", {})).toBe(false);
    expect(shouldAnimateMoney("9007199254740993", "9007199254740994", {})).toBe(false);
    expect(shouldAnimateMoney("6000000", "5799000", {})).toBe(true);
  });
});

describe("E2 Wallet Clasp Dock navigation", () => {
  it("exposes all 7 approved destinations in Direction B order and resolves nested detail routes", () => {
    expect(DESTINATIONS.map((d) => d.label)).toEqual([
      "Home",
      "Activity",
      "Plan",
      "Wealth",
      "Assistant",
      "Notifications",
      "Settings",
    ]);
    expect(activeDestinationFor("/activity/wallets/123").href).toBe("/activity");
    expect(activeDestinationFor("/wealth/goals/456").href).toBe("/wealth");
    expect(activeDestinationFor("/notifications/open/789").href).toBe("/notifications");
    expect(activeDestinationFor("/unknown").href).toBe("/home");
  });
});

describe("E3 physical wallet variant mapping", () => {
  it("deterministically maps real ledger wallet metadata without fake accounts", () => {
    expect(resolveWalletVariant({ name: "BCA Paspor Blue", type: "BANK", protected: false })).toBe("blue");
    expect(resolveWalletVariant({ name: "BCA Paspor Gold", type: "BANK", protected: false })).toBe("gold");
    expect(resolveWalletVariant({ name: "BCA Paspor Platinum", type: "BANK", protected: false })).toBe("platinum");
    expect(resolveWalletVariant({ name: "ShopeePay", type: "E_WALLET", protected: false })).toBe("shopeepay");
    expect(resolveWalletVariant({ name: "Pocket Cash", type: "CASH", protected: false })).toBe("cash");
    expect(resolveWalletVariant({ name: "Emergency Fund", type: "SAVINGS", protected: true })).toBe("savings");
    expect(resolveWalletVariant({ name: "Protected BCA", type: "BANK", protected: true })).toBe("savings");
    expect(resolveWalletVariant({ name: "Mutual Funds", type: "INVESTMENT", protected: false })).toBe("invest");
    expect(resolveWalletVariant({ name: "Credit Card", type: "LIABILITY", protected: false })).toBe("liability");
    expect(resolveWalletVariant({ name: "GoPay", type: "E_WALLET", protected: false })).toBe("default");
    expect(walletRoleLabel({ type: "LIABILITY", protected: false, archivedAt: null })).toBe("Liability");
    expect(walletRoleLabel({ type: "BANK", protected: true, archivedAt: null })).toBe("Protected savings");
  });
});

describe("E8 canonical financial invariant scenario", () => {
  it("preserves exact IDR totals across Home, Wallet, Activity, Plan, and Wealth", () => {
    // Initial: BCA Rp6.000.000, ShopeePay Rp0, Protected savings Rp4.000.000
    // Executed: Transfer Rp200.000, Fee Rp1.000, Expense Rp25.000
    // Expected: BCA Rp5.799.000, ShopeePay Rp175.000, Net worth Rp5.974.000,
    //           Income Rp0, Expenses Rp26.000, Protected Rp4.000.000, Spendable Rp1.974.000
    const bcaId = "11111111-1111-4111-8111-111111111111";
    const shopeeId = "22222222-2222-4222-8222-222222222222";
    const snapshot: Snapshot = {
      on: "2026-12-14",
      today: "2026-12-14",
      locale: "id-ID",
      payday: 25,
      draftCapIdr: "3000000",
      draftTransportIdr: "500000",
      totals: {
        assetsIdr: "5974000",
        liabilitiesIdr: "0",
        netWorthIdr: "5974000",
        incomeIdr: "0",
        expensesIdr: "26000",
        netCashFlowIdr: "-26000",
        protectedIdr: "4000000",
        spendableIdr: "1974000",
      },
      wallets: [
        {
          id: bcaId,
          name: "BCA Paspor Blue",
          type: "BANK",
          protected: false,
          balanceIdr: "5799000",
          openedAt: "2026-12-01T00:00:00Z",
          archivedAt: null,
          protectedIdr: "4000000",
          spendableIdr: "1799000",
        },
        {
          id: shopeeId,
          name: "ShopeePay",
          type: "E_WALLET",
          protected: false,
          balanceIdr: "175000",
          openedAt: "2026-12-01T00:00:00Z",
          archivedAt: null,
          protectedIdr: "0",
          spendableIdr: "175000",
        },
      ],
      recent: [
        {
          id: "33333333-3333-4333-8333-333333333333",
          type: "TRANSFER",
          purpose: "ORDINARY",
          origin: "MANUAL",
          providers: [],
          walletId: bcaId,
          walletName: "BCA Paspor Blue",
          toWalletId: shopeeId,
          toWalletName: "ShopeePay",
          categoryId: null,
          categoryName: null,
          amountIdr: "200000",
          effectiveAt: "2026-12-14T01:00:00Z",
          recordedAt: "2026-12-14T01:00:00Z",
          description: "Top up ShopeePay",
          note: "",
          reversesId: null,
          reversedById: null,
          replacesId: null,
          replacementId: null,
          feeForId: null,
          activeFeeId: "44444444-4444-4444-8444-444444444444",
          activeFeeAmountIdr: "1000",
          canChange: true,
        },
      ],
      policies: [],
      days: [
        {
          day: "2026-12-14",
          categoryId: null,
          incomeIdr: "0",
          expenseIdr: "26000",
          cashExpenseIdr: "26000",
          cashFlowIdr: "-26000",
        },
      ],
      categories: [],
      reservations: [],
      netWorthHistory: [{ day: "2026-12-14", netWorthIdr: "5974000" }],
    };

    const summary = summarize(snapshot);
    expect(formatIdr(summary.wallets[0].balanceIdr)).toBe("Rp5.799.000");
    expect(formatIdr(summary.wallets[1].balanceIdr)).toBe("Rp175.000");
    expect(formatIdr(summary.totals.netWorthIdr)).toBe("Rp5.974.000");
    expect(formatIdr(summary.totals.incomeIdr)).toBe("Rp0");
    expect(formatIdr(summary.totals.expensesIdr)).toBe("Rp26.000");
    expect(formatIdr(summary.totals.protectedIdr)).toBe("Rp4.000.000");
    expect(formatIdr(summary.totals.spendableIdr)).toBe("Rp1.974.000");
    expect(transactionAmount(summary.recent[0], bcaId)).toBe("-200000");
    expect(transactionAmount(summary.recent[0], shopeeId)).toBe("200000");
  });

  it("SkeletonBoundary applies contentClassName to inert child container and SkeletonSlot supports line/multiline variants", () => {
    const html = renderToStaticMarkup(
      createElement(
        SkeletonBoundary,
        {
          componentKey: "history",
          status: "pending",
          className: "min-[800px]:hidden",
          contentClassName: "grid gap-3.5",
        },
        createElement("div", { key: "1" }, "row-1"),
        createElement("div", { key: "2" }, "row-2"),
      ),
    );
    expect(html).toContain('class="skm min-w-0 max-w-full min-[800px]:hidden"');
    expect(html).toContain('class="min-w-0 max-w-full grid gap-3.5"');
    expect(html).toContain('aria-busy="true"');

    const lineHtml = renderToStaticMarkup(
      createElement(SkeletonSlot, { pending: true, variant: "line", width: "72%" }, "Secret Rp5.000.000"),
    );
    expect(lineHtml).toContain("sk-line");
    expect(lineHtml).not.toContain("Secret");

    const multiHtml = renderToStaticMarkup(
      createElement(SkeletonSlot, { pending: true, variant: "multiline", lines: 2 }, "Hidden copy"),
    );
    expect(multiHtml).toContain("sk-lines");
    expect(multiHtml).not.toContain("Hidden");

    const neutralHtml = renderToStaticMarkup(createElement(NeutralRouteSkeleton));
    expect(neutralHtml).not.toContain("Net worth");
  });
});
