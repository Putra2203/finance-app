"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { AnimatedMoney } from "@/lib/motion/animated-money";
import { NetworkOverlay, SkeletonBoundary, SkeletonSlot } from "@/lib/loading/skeleton";
import { MONEY_PLACEHOLDERS } from "@/lib/loading/types";
import { Surface } from "@/components/ui/wallet-primitives";
import { usePrivacy, useWalletDesk } from "@/components/shell/experience-context";
import { WalletStack } from "@/modules/ledger/wallets/wallet-stack";
import { ReceiptStrip } from "@/modules/ledger/activity/receipt-strip";
import { formatCompactIdr, formatDate, formatPercent } from "@/modules/account/settings/format";
import type { Goal } from "@/modules/goals/contracts";
import { goalMetrics } from "@/modules/goals/math";
import { useFinancialSummary } from "../query";
import type { BudgetSummary } from "../summary";

export function HomeDashboard({
  initial,
  timezone,
  primaryGoal,
  onboardingCompleted = true,
}: {
  initial: BudgetSummary;
  timezone: string;
  primaryGoal?: Goal | null;
  onboardingCompleted?: boolean;
}) {
  const router = useRouter();
  const { data, isError, isFetching, refetch } = useFinancialSummary(initial);
  const { masked } = usePrivacy();
  const { activeWalletId, setActiveWalletId } = useWalletDesk();

  const { totals, budget, recent } = data;
  const activeWallets = data.wallets.filter((w) => !w.archivedAt);
  const assetCount = activeWallets.filter((w) => w.type !== "LIABILITY").length;
  const hasLiabilities = BigInt(totals.liabilitiesIdr) > 0n;

  // Daily allowance meter percentage (from real M2 budget numbers)
  const allowanceUsedPct = (() => {
    if (!budget) return 0;
    const rec = BigInt(budget.recommendedIdr);
    const rem = BigInt(budget.todayRemainingIdr);
    if (rec <= 0n) return 100;
    const spent = rec > rem ? rec - rem : 0n;
    return Math.max(0, Math.min(100, Number((spent * 100n) / rec)));
  })();

  // Real cycle utilization ring (no invented health score — DEC-E03)
  const utilizationNum = budget ? Math.max(0, Math.min(100, Number(budget.utilization))) : null;
  const ringCirc = 2 * Math.PI * 26;

  // Real primary goal progress
  const goalPct = primaryGoal ? Math.max(0, Math.min(100, Number(goalMetrics(primaryGoal).percent ?? "0"))) : null;

  const quickActions = [
    {
      href: activeWallets.length ? "/activity?entry=add" : "/activity?tab=wallets",
      label: "Income",
      icon: ArrowDownLeft,
    },
    {
      href: activeWallets.length ? "/activity?entry=add" : "/activity?tab=wallets",
      label: "Expense",
      icon: ArrowUpRight,
    },
    {
      href: assetCount >= 2 ? "/activity?entry=transfer" : "/activity?tab=wallets",
      label: "Transfer",
      icon: ArrowLeftRight,
    },
    {
      href: activeWallets.length ? "/activity?tab=wallets" : "/activity?tab=wallets",
      label: "Adjust",
      icon: SlidersHorizontal,
    },
  ];

  return (
    <div className="grid gap-4">
      <NetworkOverlay refreshing={isFetching} />

      {isError && (
        <div className="b-cmp-err" role="alert">
          <b>Summary couldn’t refresh</b>
          <span>Showing your last confirmed figures. Nothing was changed.</span>
          <button type="button" className="b-btn" data-variant="ghost" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      )}

      {/* Hero Net Worth + Spendable / Protected split */}
      <section className="grid gap-3" aria-label="Net worth">
        <SkeletonBoundary componentKey="netWorth" status="ready">
          <p className="eyebrow">Net worth</p>
          <p className="serif mt-1 text-[44px] leading-[1.02] text-[var(--ink)] sm:text-[48px]">
            <AnimatedMoney
              valueIdr={totals.netWorthIdr}
              masked={masked}
              placeholder={MONEY_PLACEHOLDERS.netWorth}
            />
          </p>
          {hasLiabilities && (
            <p className="sub mt-1">
              Assets <AnimatedMoney valueIdr={totals.assetsIdr} masked={masked} /> · Liabilities{" "}
              <AnimatedMoney valueIdr={totals.liabilitiesIdr} masked={masked} />
            </p>
          )}
        </SkeletonBoundary>

        <SkeletonBoundary componentKey="spendable" status="ready">
          <dl className="grid grid-cols-2 gap-2.5">
            <Link
              href="/activity?tab=wallets"
              className="rounded-2xl bg-[rgba(255,240,220,0.05)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--line)] transition hover:bg-[rgba(255,240,220,0.08)]"
            >
              <dt className="text-[11px] tracking-[0.04em] text-[var(--mute)]">Spendable</dt>
              <dd className="mt-0.5 text-base font-semibold text-[var(--ink)]">
                <AnimatedMoney valueIdr={totals.spendableIdr} masked={masked} />
              </dd>
            </Link>
            <Link
              href="/activity?tab=wallets"
              className="rounded-2xl bg-[rgba(255,240,220,0.05)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--line)] transition hover:bg-[rgba(255,240,220,0.08)]"
            >
              <dt className="flex items-center gap-1 text-[11px] tracking-[0.04em] text-[var(--mute)]">
                <Lock size={11} aria-hidden="true" />
                Protected savings
              </dt>
              <dd className="mt-0.5 text-base font-semibold text-[var(--ink)]">
                <AnimatedMoney valueIdr={totals.protectedIdr} masked={masked} />
              </dd>
            </Link>
          </dl>
        </SkeletonBoundary>
      </section>

      {/* Mobile Physical Wallet Card Stack (desktop shows persistent WalletDeskPane) */}
      <div className="min-[800px]:hidden">
        <WalletStack
          wallets={data.wallets}
          activeWalletId={activeWalletId}
          masked={masked}
          onSelectWallet={(id) => setActiveWalletId(id)}
          onOpenWallet={(w) => {
            setActiveWalletId(w.id);
            router.push(`/activity/wallets/${w.id}`);
          }}
        />
      </div>

      {/* Daily Allowance Card */}
      <SkeletonBoundary componentKey="allowance" status="ready">
        <Link
          href="/plan"
          className="grid gap-2.5 rounded-[24px] bg-gradient-to-b from-[rgba(255,240,220,0.07)] to-[rgba(255,240,220,0.03)] px-4.5 py-4 shadow-[inset_0_0_0_1px_var(--line)] transition hover:from-[rgba(255,240,220,0.09)]"
          aria-label="Today's daily allowance"
        >
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="eyebrow">Today’s allowance</p>
              <p className="serif mt-1 text-[34px] leading-[1.05] text-[var(--ink)]">
                {budget ? (
                  <>
                    <AnimatedMoney
                      valueIdr={budget.todayRemainingIdr}
                      masked={masked}
                      placeholder={MONEY_PLACEHOLDERS.allowance}
                    />{" "}
                    <small className="font-sans text-[13px] text-[var(--mute)]">left</small>
                  </>
                ) : (
                  <span className="text-[26px] text-[var(--mute)]">No budget set</span>
                )}
              </p>
            </div>
            {data.daysUntilPayday !== null && (
              <span className="rounded-full bg-[rgba(255,240,220,0.06)] px-3 py-1 text-xs font-semibold text-[var(--mute)]">
                {data.daysUntilPayday}d to payday
              </span>
            )}
          </div>
          {budget ? (
            <div className="grid gap-1.5">
              <div className="b-tray">
                <i className="b-tray-fill" style={{ width: `${allowanceUsedPct}%` }} />
              </div>
              <p className="text-xs text-[var(--mute)]">
                Recommended <AnimatedMoney valueIdr={budget.recommendedIdr} masked={masked} /> / day
                {budget.utilization !== null ? ` · ${formatPercent(budget.utilization)} of cycle budget used` : ""}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[var(--ice)]">Set a monthly budget in Plan to track your daily pace →</p>
          )}
        </Link>
      </SkeletonBoundary>

      {/* 4 Tactile Quick Actions */}
      <nav className="grid max-w-[480px] grid-cols-4 gap-2" aria-label="Quick actions">
        {quickActions.map(({ href, label, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[20px] bg-[rgba(255,240,220,0.04)] py-2.5 text-xs font-semibold text-[var(--ink)] shadow-[inset_0_0_0_1px_var(--line)] transition active:scale-95 hover:bg-[rgba(255,240,220,0.08)]"
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_25%,#4a413a,#2a2420)] text-[var(--pearl)] shadow-[inset_0_0_0_1px_rgba(255,240,220,0.18),0_4px_8px_-3px_#000]">
              <Icon size={20} aria-hidden="true" />
            </span>
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      {/* Editorial Duo: Real Cycle Status (DEC-E03) + Primary Wealth Target */}
      <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Link
          href="/plan"
          className="relative flex items-center gap-3 rounded-[22px] bg-[rgba(255,240,220,0.05)] p-3.5 shadow-[inset_0_0_0_1px_var(--line)] transition hover:bg-[rgba(255,240,220,0.08)]"
          aria-label="Cycle budget status"
        >
          <div className="relative grid h-16 w-16 flex-none place-items-center">
            <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
              <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
              {utilizationNum !== null && (
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke={utilizationNum >= 85 ? "var(--warn)" : "var(--pearl)"}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${(ringCirc * utilizationNum) / 100} ${ringCirc}`}
                  transform="rotate(-90 32 32)"
                />
              )}
            </svg>
            <b className="serif absolute text-[22px] font-normal leading-none text-[var(--ink)]">
              {utilizationNum !== null ? `${Math.round(utilizationNum)}%` : "—"}
            </b>
          </div>
          <div className="min-w-0">
            <p className="eyebrow">Cycle budget</p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
              {budget
                ? utilizationNum !== null && utilizationNum >= 85
                  ? "Near limit"
                  : "On track"
                : "Not configured"}
            </p>
            <p className="text-xs text-[var(--mute)]">
              {data.savingRate !== null ? `Saving rate ${data.savingRate}%` : `Through ${formatDate(data.on, timezone)}`}
            </p>
          </div>
        </Link>

        <SkeletonBoundary componentKey="target" status="ready">
          <Link
            href={primaryGoal ? `/wealth/goals/${primaryGoal.id}` : "/wealth?tab=goals"}
            className="flex h-full flex-col justify-between rounded-[22px] bg-[rgba(255,240,220,0.05)] p-3.5 shadow-[inset_0_0_0_1px_var(--line)] transition hover:bg-[rgba(255,240,220,0.08)]"
            aria-label={primaryGoal ? `${primaryGoal.name} progress` : "Set primary wealth target"}
          >
            <div>
              <p className="eyebrow truncate">
                {primaryGoal ? primaryGoal.name : "Primary target"}
              </p>
              <p className="serif num mt-1 text-[32px] leading-none text-[var(--ink)]">
                {goalPct !== null ? formatPercent(goalPct) : "Set goal"}
              </p>
            </div>
            {primaryGoal && goalPct !== null ? (
              <div className="mt-3">
                <div className="relative h-2 rounded bg-[#0f0d0b] shadow-[inset_0_1px_2px_#000]">
                  <i
                    className="absolute inset-y-0 left-0 rounded bg-gradient-to-r from-[var(--lav)] to-[var(--ice)]"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-[var(--mute)]">
                  Target{" "}
                  <span title={masked ? undefined : formatCompactIdr(primaryGoal.targetIdr)}>
                    {masked ? "Rp••••" : formatCompactIdr(primaryGoal.targetIdr)}
                  </span>
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-[var(--ice)]">Create a primary goal in Wealth →</p>
            )}
          </Link>
        </SkeletonBoundary>
      </section>

      {/* Monthly Cash Flow Summary Strip */}
      <Surface className="grid gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="serif text-2xl text-[var(--ink)]">This month</h2>
          <span className="sub">Through {formatDate(data.on, timezone)}</span>
        </div>
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl bg-[rgba(255,240,220,0.04)] p-3">
            <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Income</dt>
            <dd className="mt-1 text-sm font-semibold text-[var(--pos)]">
              <AnimatedMoney valueIdr={totals.incomeIdr} masked={masked} />
            </dd>
          </div>
          <div className="rounded-2xl bg-[rgba(255,240,220,0.04)] p-3">
            <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Expenses</dt>
            <dd className="mt-1 text-sm font-semibold text-[var(--ink)]">
              <AnimatedMoney valueIdr={totals.expensesIdr} masked={masked} />
            </dd>
          </div>
          <div className="rounded-2xl bg-[rgba(255,240,220,0.04)] p-3">
            <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Net savings</dt>
            <dd className="mt-1 text-sm font-semibold text-[var(--ink)]">
              <AnimatedMoney valueIdr={data.savingsIdr} masked={masked} />
            </dd>
          </div>
          <div className="rounded-2xl bg-[rgba(255,240,220,0.04)] p-3">
            <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Investments</dt>
            <dd className="mt-1 text-sm font-semibold text-[var(--ink)]">
              <AnimatedMoney valueIdr={data.investmentIdr} masked={masked} />
            </dd>
          </div>
        </dl>
      </Surface>

      {/* Actionable Insights / Real Budget Alerts */}
      <SkeletonBoundary componentKey="insights" status="ready">
        <section aria-label="Financial insights" className="grid gap-2">
          {budget?.alerts.length ? (
            <ul className="grid list-none gap-2 p-0">
              {budget.alerts.slice(0, 3).map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-center gap-2.5 rounded-[18px] bg-[rgba(240,178,90,0.09)] px-3.5 py-2.5 text-[13.5px] shadow-[inset_0_0_0_1px_rgba(240,178,90,0.22)]"
                >
                  <AlertTriangle size={17} className="shrink-0 text-[var(--warn)]" aria-hidden="true" />
                  <span className="flex-1">{alert.text}</span>
                  <Link href="/plan" className="text-xs font-semibold text-[var(--ice)] underline underline-offset-2">
                    Open Plan
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-2.5 rounded-[18px] bg-[rgba(156,201,232,0.08)] px-3.5 py-2.5 text-[13.5px] shadow-[inset_0_0_0_1px_rgba(156,201,232,0.2)]">
              <ShieldCheck size={17} className="shrink-0 text-[var(--ice)]" aria-hidden="true" />
              <span className="flex-1">
                <SkeletonSlot pending={false} placeholder="No budget warnings this cycle.">
                  {budget ? "No budget warnings right now. Spending is within your cycle limits." : "Budget alerts will appear here once your first budget is configured."}
                </SkeletonSlot>
              </span>
            </div>
          )}
        </section>
      </SkeletonBoundary>

      {/* Recent Activity on Receipt Paper */}
      <SkeletonBoundary componentKey="history" status="ready">
        <section aria-label="Recent activity" className="grid gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="serif text-[26px] text-[var(--ink)]">Recent</h2>
            <Link
              href="/activity"
              className="text-xs font-semibold text-[var(--ice)] underline underline-offset-2"
            >
              See all
            </Link>
          </div>
          <ReceiptStrip
            transactions={recent.slice(0, 4)}
            timeZone={timezone}
            masked={masked}
            animate={false}
            emptyMessage="No transactions recorded yet."
            onSelect={(tx) => router.push(`/activity/transactions/${tx.id}`)}
          />
        </section>
      </SkeletonBoundary>

      {!onboardingCompleted && (
        <Surface className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="serif text-xl text-[var(--ink)]">Finish setting up Compound</p>
            <p className="sub">Confirm your payday, opening balances, and initial targets.</p>
          </div>
          <Link href="/onboarding" className="b-btn" data-variant="primary">
            Continue setup
          </Link>
        </Surface>
      )}
    </div>
  );
}
