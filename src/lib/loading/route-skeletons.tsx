"use client";

import { WalletCard } from "@/modules/ledger/wallets/wallet-card";
import { SkeletonBoundary, SkeletonSlot } from "./skeleton";
import { MONEY_PLACEHOLDERS } from "./types";

const SKELETON_WALLETS = {
  blue: { id: "sk-blue", name: "BCA Paspor Blue", type: "BANK" as const, protected: false, balanceIdr: "0" },
  shopeepay: { id: "sk-sp", name: "ShopeePay", type: "E_WALLET" as const, protected: false, balanceIdr: "0" },
  savings: { id: "sk-sav", name: "Emergency Fund", type: "SAVINGS" as const, protected: true, balanceIdr: "0" },
} as const;

function ReceiptRowsSkeleton({ groups = 1, rowsPerGroup = 3 }: { groups?: number; rowsPerGroup?: number }) {
  const widths = [
    { merchant: "Coffee & Bakery", meta: "Food · BCA Debit", amount: "-Rp48.000" },
    { merchant: "Daily Groceries", meta: "Groceries · ShopeePay", amount: "-Rp165.000" },
    { merchant: "Commuter Transit", meta: "Transport · BCA Debit", amount: "-Rp22.000" },
    { merchant: "Monthly Utilities", meta: "Bills · BCA Debit", amount: "-Rp340.000" },
  ];

  return (
    <div className="b-hist">
      <div className="b-slit" aria-hidden="true" />
      <div className="b-strip-wrap">
        <div className="b-strip b-paper">
          {Array.from({ length: groups }, (_, gIdx) => (
            <section key={gIdx} className="b-day relative z-10">
              <div className="b-stamp-d">
                <SkeletonSlot pending placeholder="14 DEC 2026">
                  {null}
                </SkeletonSlot>
              </div>
              <ol>
                {Array.from({ length: rowsPerGroup }, (_, rIdx) => {
                  const row = widths[(gIdx * rowsPerGroup + rIdx) % widths.length];
                  return (
                    <li key={rIdx}>
                      <div className="b-tx">
                        <time>
                          <SkeletonSlot pending placeholder="09:42">
                            {null}
                          </SkeletonSlot>
                        </time>
                        <span className="b-tx-m">
                          <b>
                            <SkeletonSlot pending placeholder={row.merchant}>
                              {null}
                            </SkeletonSlot>
                          </b>
                          <small>
                            <SkeletonSlot pending placeholder={row.meta}>
                              {null}
                            </SkeletonSlot>
                          </small>
                        </span>
                        <b className="b-tx-a num">
                          <SkeletonSlot pending placeholder={row.amount}>
                            {null}
                          </SkeletonSlot>
                        </b>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function PhysicalCardSkeleton({ variant = "blue" }: { variant?: "blue" | "shopeepay" | "savings" }) {
  return <WalletCard wallet={SKELETON_WALLETS[variant]} skeleton sheen={false} />;
}

/**
 * Neutral non-Home fallback for parent (app)/loading.tsx.
 * Never displays Home-specific financial content while another destination loads.
 */
export function NeutralRouteSkeleton() {
  return (
    <SkeletonBoundary componentKey="route" status="pending" className="grid gap-4">
      <div className="b-card-s grid gap-3">
        <div className="h-4 w-24 rounded-md" data-sk-shape="" />
        <div className="h-9 w-56 rounded-lg" data-sk-shape="" />
        <div className="b-tray">
          <i className="b-tray-fill w-full" data-sk-shape="" />
        </div>
      </div>
      <div className="b-card-s grid gap-2.5">
        <div className="h-5 w-40 rounded-md" data-sk-shape="" />
        <div className="h-12 w-full rounded-[14px]" data-sk-shape="" />
        <div className="h-12 w-full rounded-[14px]" data-sk-shape="" />
      </div>
    </SkeletonBoundary>
  );
}

export function AssistantRouteSkeleton() {
  return (
    <SkeletonBoundary componentKey="route" status="pending" className="grid gap-4">
      <div className="rounded-2xl border border-[rgba(182,164,255,0.3)] bg-[rgba(182,164,255,0.08)] p-3.5">
        <SkeletonSlot pending placeholder="Assistant preview — conversational guidance is scheduled for a future milestone.">
          {null}
        </SkeletonSlot>
      </div>
      <div className="b-card-s grid gap-3">
        <div className="h-16 w-4/5 rounded-[20px]" data-sk-shape="" />
        <div className="h-12 w-full rounded-full" data-sk-shape="" />
        <div className="h-12 w-full rounded-full" data-sk-shape="" />
      </div>
    </SkeletonBoundary>
  );
}

export function ProfileRouteSkeleton() {
  return (
    <SkeletonBoundary componentKey="settings" status="pending" className="grid gap-4">
      <div className="b-card-s flex items-center gap-3.5">
        <span className="h-14 w-14 flex-none rounded-full" data-sk-shape="" />
        <div className="grid gap-1.5">
          <b className="text-lg">
            <SkeletonSlot pending placeholder="Account owner">
              {null}
            </SkeletonSlot>
          </b>
          <small className="sub">
            <SkeletonSlot pending placeholder="owner@example.com">
              {null}
            </SkeletonSlot>
          </small>
        </div>
      </div>
      <div className="b-card-s grid gap-3">
        <div className="h-12 w-full rounded-[14px]" data-sk-shape="" />
        <div className="h-12 w-full rounded-[14px]" data-sk-shape="" />
      </div>
    </SkeletonBoundary>
  );
}

export function HomeRouteSkeleton() {
  return (
    <div className="grid gap-4">
      {/* Hero Net Worth + Spendable / Protected split */}
      <SkeletonBoundary componentKey="netWorth" status="pending" className="grid gap-3">
        <div>
          <p className="eyebrow">Net worth</p>
          <p className="serif mt-1 text-[44px] leading-[1.02] sm:text-[48px]">
            <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.netWorth}>
              {null}
            </SkeletonSlot>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[rgba(255,240,220,0.05)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--line)]">
            <dt className="text-[11px] tracking-[0.04em] text-[var(--mute)]">Spendable</dt>
            <dd className="mt-0.5 text-base font-semibold">
              <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.wallet}>
                {null}
              </SkeletonSlot>
            </dd>
          </div>
          <div className="rounded-2xl bg-[rgba(255,240,220,0.05)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--line)]">
            <dt className="text-[11px] tracking-[0.04em] text-[var(--mute)]">Protected savings</dt>
            <dd className="mt-0.5 text-base font-semibold">
              <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.wallet}>
                {null}
              </SkeletonSlot>
            </dd>
          </div>
        </dl>
      </SkeletonBoundary>

      {/* Mobile Physical Wallet Stack */}
      <SkeletonBoundary componentKey="cards" status="pending" className="min-[800px]:hidden">
        <div className="b-deck">
          <div className="b-mat">
            <div className="b-stack" style={{ paddingTop: "52px" }}>
              <div className="invisible pointer-events-none" aria-hidden="true">
                <div className="wcard wc-default" />
              </div>
              <div
                className="b-cs"
                style={{ zIndex: 12, transform: "translateY(0px) scale(0.91)", ["--dim" as string]: "0.28" }}
              >
                <PhysicalCardSkeleton variant="savings" />
              </div>
              <div
                className="b-cs"
                style={{ zIndex: 16, transform: "translateY(26px) scale(0.955)", ["--dim" as string]: "0.14" }}
              >
                <PhysicalCardSkeleton variant="shopeepay" />
              </div>
              <div className="b-cs is-front" style={{ zIndex: 20, transform: "translateY(52px) scale(1)" }}>
                <PhysicalCardSkeleton variant="blue" />
              </div>
            </div>
          </div>
          <div className="b-ctl">
            <div className="b-ctl-row">
              <span className="b-rnd" data-sk-shape="" />
              <div className="b-ctl-title grid justify-items-center gap-1">
                <b className="serif">
                  <SkeletonSlot pending placeholder="Primary Bank">
                    {null}
                  </SkeletonSlot>
                </b>
                <small>
                  <SkeletonSlot pending placeholder="Spendable · 1 of 3">
                    {null}
                  </SkeletonSlot>
                </small>
              </div>
              <span className="b-rnd" data-sk-shape="" />
            </div>
          </div>
        </div>
      </SkeletonBoundary>

      {/* Daily Allowance Card */}
      <SkeletonBoundary componentKey="allowance" status="pending">
        <div className="grid gap-2.5 rounded-[24px] bg-gradient-to-b from-[rgba(255,240,220,0.07)] to-[rgba(255,240,220,0.03)] px-4.5 py-4 shadow-[inset_0_0_0_1px_var(--line)]">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="eyebrow">Today’s allowance</p>
              <p className="serif mt-1 text-[34px] leading-[1.05]">
                <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.allowance}>
                  {null}
                </SkeletonSlot>
              </p>
            </div>
            <span className="rounded-full px-3 py-1 text-xs" data-sk-shape="">
              12d to payday
            </span>
          </div>
          <div className="grid gap-1.5">
            <div className="b-tray">
              <i className="b-tray-fill w-full" data-sk-shape="" />
            </div>
            <p className="text-xs">
              <SkeletonSlot pending placeholder="Recommended Rp150.000 / day · 45% of cycle budget used">
                {null}
              </SkeletonSlot>
            </p>
          </div>
        </div>
      </SkeletonBoundary>

      {/* 4 Tactile Quick Actions */}
      <div className="grid max-w-[480px] grid-cols-4 gap-2" aria-hidden="true">
        {["Income", "Expense", "Transfer", "Adjust"].map((label) => (
          <div
            key={label}
            className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[20px] bg-[rgba(255,240,220,0.04)] py-2.5 text-xs font-semibold text-[var(--mute)] shadow-[inset_0_0_0_1px_var(--line)]"
          >
            <span className="h-11 w-11 rounded-full bg-[rgba(255,232,200,0.085)]" />
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* Editorial Duo */}
      <SkeletonBoundary componentKey="target" status="pending">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-[22px] bg-[rgba(255,240,220,0.05)] p-3.5 shadow-[inset_0_0_0_1px_var(--line)]">
            <span className="h-16 w-16 flex-none rounded-full" data-sk-shape="" />
            <div className="grid min-w-0 gap-1">
              <p className="eyebrow">Cycle budget</p>
              <p className="text-sm font-semibold">
                <SkeletonSlot pending placeholder="On track">
                  {null}
                </SkeletonSlot>
              </p>
            </div>
          </div>
          <div className="grid gap-2 rounded-[22px] bg-[rgba(255,240,220,0.05)] p-3.5 shadow-[inset_0_0_0_1px_var(--line)]">
            <p className="eyebrow">Primary target</p>
            <p className="serif text-[30px] leading-none">
              <SkeletonSlot pending placeholder="62%">
                {null}
              </SkeletonSlot>
            </p>
            <div className="b-beads">
              <i className="w-full" data-sk-shape="" />
            </div>
          </div>
        </div>
      </SkeletonBoundary>

      {/* Recent Activity Receipt Paper */}
      <SkeletonBoundary componentKey="history" status="pending">
        <div className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="serif text-[24px] text-[var(--ink)]">Recent activity</h2>
            <span className="text-xs text-[var(--mute)]">See all</span>
          </div>
          <ReceiptRowsSkeleton groups={1} rowsPerGroup={3} />
        </div>
      </SkeletonBoundary>
    </div>
  );
}

export function ActivityRouteSkeleton() {
  return (
    <div className="grid gap-4">
      <SkeletonBoundary componentKey="history" status="pending" className="grid gap-3.5">
        {/* Segmented tabs */}
        <div className="b-seg">
          <span className="flex min-h-[44px] flex-1 items-center justify-center rounded-[13px] bg-[#3a332d] text-sm font-semibold text-[var(--ink)]">
            Transactions
          </span>
          <span className="flex min-h-[44px] flex-1 items-center justify-center text-sm font-semibold text-[var(--mute)]">
            Wallets
          </span>
          <span className="flex min-h-[44px] flex-1 items-center justify-center text-sm font-semibold text-[var(--mute)]">
            Gmail sync
          </span>
        </div>

        {/* Search + filter toolbar */}
        <div className="flex gap-2">
          <div className="h-11 flex-1 rounded-[14px]" data-sk-shape="" />
          <div className="h-11 w-11 rounded-[14px]" data-sk-shape="" />
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-hidden">
          {["All types", "Expense", "Income", "Transfer"].map((chip) => (
            <span key={chip} className="inline-flex h-10 items-center rounded-full px-4 text-xs" data-sk-shape="">
              {chip}
            </span>
          ))}
        </div>

        {/* Parchment receipt timeline */}
        <ReceiptRowsSkeleton groups={2} rowsPerGroup={3} />
      </SkeletonBoundary>
    </div>
  );
}

export function WalletDetailRouteSkeleton() {
  return (
    <div className="grid gap-4">
      <SkeletonBoundary componentKey="walletDetail" status="pending" className="grid gap-4">
        <PhysicalCardSkeleton variant="blue" />

        <div className="b-card-s grid gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="grid gap-1">
              <p className="eyebrow">Wallet balance</p>
              <p className="serif text-[32px] leading-none">
                <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.wallet}>
                  {null}
                </SkeletonSlot>
              </p>
            </div>
            <span className="rounded-full px-3 py-1 text-xs" data-sk-shape="">
              Spendable
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="h-11 w-28 rounded-full" data-sk-shape="" />
            <span className="h-11 w-28 rounded-full" data-sk-shape="" />
            <span className="h-11 w-28 rounded-full" data-sk-shape="" />
          </div>
        </div>

        <ReceiptRowsSkeleton groups={1} rowsPerGroup={4} />
      </SkeletonBoundary>
    </div>
  );
}

export function TransactionDetailRouteSkeleton() {
  return (
    <SkeletonBoundary componentKey="txDetail" status="pending">
      <section className="b-card-s grid justify-items-center gap-3 py-6 text-center">
        <p className="num text-[36px] font-semibold leading-tight">
          <SkeletonSlot pending placeholder="-Rp125.000">
            {null}
          </SkeletonSlot>
        </p>
        <h2 className="serif text-[28px] leading-tight">
          <SkeletonSlot pending placeholder="Merchant Transaction">
            {null}
          </SkeletonSlot>
        </h2>
        <p className="sub">
          <SkeletonSlot pending placeholder="Primary Bank · 14 Dec 2026, 09:42 WIB">
            {null}
          </SkeletonSlot>
        </p>
      </section>
    </SkeletonBoundary>
  );
}

export function PlanRouteSkeleton() {
  return (
    <div className="grid gap-4">
      {/* Daily allowance card */}
      <SkeletonBoundary componentKey="allowance" status="pending">
        <div className="b-card-s grid gap-3">
          <p className="eyebrow">Today’s allowance</p>
          <p className="serif text-[42px] leading-[1.05]">
            <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.allowance}>
              {null}
            </SkeletonSlot>
          </p>
          <div className="b-tray">
            <i className="b-tray-fill w-full" data-sk-shape="" />
          </div>
          <p className="sub">
            <SkeletonSlot pending placeholder="Recommended Rp150.000 / day across 18 days left">
              {null}
            </SkeletonSlot>
          </p>
        </div>
      </SkeletonBoundary>

      {/* Segmented monthly budget meter */}
      <SkeletonBoundary componentKey="budget" status="pending">
        <div className="b-card-s grid gap-3">
          <p className="eyebrow">Cycle budget</p>
          <div className="b-seg-meter">
            <i className="flex-1" data-sk-shape="" />
          </div>
          <dl className="grid grid-cols-3 gap-2 pt-1">
            {["Budget", "Spent", "Remaining"].map((label) => (
              <div key={label} className="grid gap-1">
                <dt className="eyebrow">{label}</dt>
                <dd className="num text-lg font-semibold">
                  <SkeletonSlot pending placeholder="Rp3.2M">
                    {null}
                  </SkeletonSlot>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </SkeletonBoundary>

      {/* Category Envelopes with coin-stack trays */}
      <SkeletonBoundary componentKey="categories" status="pending" className="grid gap-2.5">
        <h2 className="serif text-[26px] text-[var(--ink)]">Envelopes</h2>
        <ul className="grid list-none gap-2.5 p-0">
          {["#FF8A5B", "#8C9DFF", "#6FD3FF"].map((hue, idx) => (
            <li key={idx} className="b-env" style={{ ["--hue" as string]: hue }}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <b>
                  <SkeletonSlot pending placeholder="Food & Dining">
                    {null}
                  </SkeletonSlot>
                </b>
                <span className="num text-[13px]">
                  <SkeletonSlot pending placeholder="Rp850.000 / Rp1.500.000">
                    {null}
                  </SkeletonSlot>
                </span>
              </div>
              <div className="b-tray b-coin">
                <i className="w-full" data-sk-shape="" />
              </div>
              <p className="text-xs">
                <SkeletonSlot pending placeholder="56% used · Rp650.000 left">
                  {null}
                </SkeletonSlot>
              </p>
            </li>
          ))}
        </ul>
      </SkeletonBoundary>

      {/* Daily Spending SVG skeleton matching Plan viewBox 340x160 */}
      <SkeletonBoundary componentKey="spendChart" status="pending">
        <div className="b-card-s grid gap-3">
          <p className="eyebrow">Daily spending</p>
          <svg viewBox="0 0 340 160" className="h-auto w-full" aria-hidden="true">
            <rect className="plot-sk" x="40" y="14" width="296" height="124" rx="8" />
          </svg>
        </div>
      </SkeletonBoundary>
    </div>
  );
}

export function WealthRouteSkeleton() {
  return (
    <div className="grid gap-4">
      {/* Segmented Wealth tabs */}
      <div className="b-seg" aria-hidden="true">
        <span className="flex min-h-[44px] flex-1 items-center justify-center rounded-[13px] bg-[#3a332d] text-sm font-semibold text-[var(--ink)]">
          Overview
        </span>
        <span className="flex min-h-[44px] flex-1 items-center justify-center text-sm font-semibold text-[var(--mute)]">
          Goals
        </span>
        <span className="flex min-h-[44px] flex-1 items-center justify-center text-sm font-semibold text-[var(--mute)]">
          Projection
        </span>
      </div>

      {/* Net worth hero */}
      <SkeletonBoundary componentKey="netWorth" status="pending" className="grid gap-3">
        <div>
          <p className="eyebrow">Net worth</p>
          <p className="serif mt-1 text-[44px] leading-[1.02]">
            <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.netWorth}>
              {null}
            </SkeletonSlot>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2.5">
          {["Assets", "Protected savings"].map((label) => (
            <div
              key={label}
              className="rounded-2xl bg-[rgba(255,240,220,0.05)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--line)]"
            >
              <dt className="text-[11px] tracking-[0.04em] text-[var(--mute)]">{label}</dt>
              <dd className="mt-0.5 text-base font-semibold">
                <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.wallet}>
                  {null}
                </SkeletonSlot>
              </dd>
            </div>
          ))}
        </dl>
      </SkeletonBoundary>

      {/* Wealth Journey Chart matching Wealth viewBox 340x210 */}
      <SkeletonBoundary componentKey="projection" status="pending">
        <div className="b-card-s grid gap-3">
          <p className="eyebrow">Wealth journey</p>
          <svg viewBox="0 0 340 210" className="h-auto w-full" aria-hidden="true">
            <rect className="plot-sk" x="50" y="14" width="280" height="170" rx="8" />
          </svg>
        </div>
      </SkeletonBoundary>

      {/* 5-node Milestone Map */}
      <SkeletonBoundary componentKey="milestones" status="pending">
        <div className="b-card-s grid gap-3">
          <p className="eyebrow">Milestones</p>
          <ol className="b-mmap">
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n}>
                <i data-sk-shape="">{n}</i>
                <b>
                  <SkeletonSlot pending placeholder="10M">
                    {null}
                  </SkeletonSlot>
                </b>
              </li>
            ))}
          </ol>
        </div>
      </SkeletonBoundary>

      {/* Goals list */}
      <SkeletonBoundary componentKey="goals" status="pending">
        <div className="b-card-s grid gap-3">
          <h2 className="serif text-2xl text-[var(--ink)]">Goals</h2>
          {[0, 1].map((idx) => (
            <div key={idx} className="grid gap-2 border-t border-[var(--line)] pt-3 first:border-t-0 first:pt-0">
              <div className="flex justify-between gap-2">
                <b>
                  <SkeletonSlot pending placeholder="Emergency Fund">
                    {null}
                  </SkeletonSlot>
                </b>
                <span className="num text-sm">
                  <SkeletonSlot pending placeholder="68%">
                    {null}
                  </SkeletonSlot>
                </span>
              </div>
              <div className="b-tray">
                <i className="b-tray-fill w-full" data-sk-shape="" />
              </div>
            </div>
          ))}
        </div>
      </SkeletonBoundary>
    </div>
  );
}

export function GoalDetailRouteSkeleton() {
  return (
    <SkeletonBoundary componentKey="goals" status="pending" className="grid gap-4">
      <div className="b-card-s grid gap-2.5">
        <p className="eyebrow">
          <SkeletonSlot pending placeholder="Emergency fund · Active">
            {null}
          </SkeletonSlot>
        </p>
        <h2 className="serif text-3xl">
          <SkeletonSlot pending placeholder="Emergency Fund">
            {null}
          </SkeletonSlot>
        </h2>
        <p className="serif text-[42px] leading-none">
          <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.wallet}>
            {null}
          </SkeletonSlot>
        </p>
        <div className="b-tray">
          <i className="b-tray-fill w-full" data-sk-shape="" />
        </div>
      </div>

      <div className="b-card-s grid gap-3">
        <h3 className="serif text-2xl text-[var(--ink)]">Goal details</h3>
        <div className="grid grid-cols-2 gap-2.5">
          {["Target", "Remaining", "Priority", "Target date", "Planned / month", "Estimated"].map((label) => (
            <div
              key={label}
              className="grid gap-1 rounded-[14px] bg-[rgba(255,240,220,0.04)] p-3 shadow-[inset_0_0_0_1px_var(--line)]"
            >
              <span className="text-xs text-[var(--mute)]">{label}</span>
              <strong className="num text-sm">
                <SkeletonSlot pending placeholder="Rp12.000.000">
                  {null}
                </SkeletonSlot>
              </strong>
            </div>
          ))}
        </div>
      </div>
    </SkeletonBoundary>
  );
}

export function NotificationsRouteSkeleton() {
  return (
    <SkeletonBoundary componentKey="notifications" status="pending" className="grid gap-3.5">
      <div className="b-seg">
        <span className="flex min-h-[44px] flex-1 items-center justify-center rounded-[13px] bg-[#3a332d] text-sm font-semibold text-[var(--ink)]">
          Inbox
        </span>
        <span className="flex min-h-[44px] flex-1 items-center justify-center text-sm font-semibold text-[var(--mute)]">
          Preferences
        </span>
      </div>

      <ul className="grid list-none gap-2.5 p-0">
        {[0, 1, 2, 3, 4].map((idx) => (
          <li
            key={idx}
            className="flex items-center gap-3 rounded-[20px] bg-[rgba(255,240,220,0.04)] p-3.5 shadow-[inset_0_0_0_1px_var(--line)]"
          >
            <i className="h-2.5 w-2.5 flex-none rounded-full" data-sk-shape="" />
            <div className="grid min-w-0 flex-1 gap-1.5">
              <b className="text-[14.5px]">
                <SkeletonSlot pending placeholder="Monthly budget pace update for this cycle">
                  {null}
                </SkeletonSlot>
              </b>
              <small className="text-xs">
                <SkeletonSlot pending placeholder="Budget · 14 Dec 2026">
                  {null}
                </SkeletonSlot>
              </small>
            </div>
            <span className="h-8 w-16 flex-none rounded-full" data-sk-shape="" />
          </li>
        ))}
      </ul>
    </SkeletonBoundary>
  );
}

export function SettingsRouteSkeleton() {
  return (
    <SkeletonBoundary componentKey="settings" status="pending" className="grid gap-4">
      <div className="b-card-s grid gap-1">
        {[
          { title: "Account owner", sub: "owner@example.com" },
          { title: "Gmail connection", sub: "Read-only transaction sync, filters, and review queue" },
          { title: "Notifications & Web Push devices", sub: "Quiet hours, privacy previews, and enrolled devices" },
        ].map((row) => (
          <div key={row.title} className="row">
            <span className="icon-well" data-sk-shape="" />
            <span className="row-copy gap-1">
              <b>
                <SkeletonSlot pending placeholder={row.title}>
                  {null}
                </SkeletonSlot>
              </b>
              <small>
                <SkeletonSlot pending placeholder={row.sub}>
                  {null}
                </SkeletonSlot>
              </small>
            </span>
          </div>
        ))}
      </div>

      {[0, 1].map((idx) => (
        <div key={idx} className="b-card-s grid gap-3">
          <h2 className="serif text-2xl">
            <SkeletonSlot pending placeholder="Regional & display">
              {null}
            </SkeletonSlot>
          </h2>
          <div className="grid gap-2">
            <div className="h-12 w-full rounded-[14px]" data-sk-shape="" />
            <div className="h-12 w-full rounded-[14px]" data-sk-shape="" />
          </div>
        </div>
      ))}
    </SkeletonBoundary>
  );
}
