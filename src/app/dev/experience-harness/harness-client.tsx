"use client";

import { useState } from "react";
import {
  ActivityRouteSkeleton,
  AssistantRouteSkeleton,
  HomeRouteSkeleton,
  NotificationsRouteSkeleton,
  PlanRouteSkeleton,
  ProfileRouteSkeleton,
  SettingsRouteSkeleton,
  ShellLoadingFrame,
  WalletDetailRouteSkeleton,
  WealthRouteSkeleton,
} from "@/lib/loading/route-skeletons";
import { EmptyCard, ErrorCard, NetworkOverlay } from "@/lib/loading/skeleton";
import { WalletStack } from "@/modules/ledger/wallets/wallet-stack";
import { ReceiptStrip } from "@/modules/ledger/activity/receipt-strip";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { AnimatedMoney } from "@/lib/motion/animated-money";
import type { Transaction, Wallet } from "@/modules/ledger/domain/contracts";

const SAMPLE_WALLETS: Wallet[] = [
  { id: "w-blue", name: "BCA Paspor Blue", type: "BANK", protected: false, balanceIdr: "5799000", openedAt: null, archivedAt: null },
  { id: "w-shopee", name: "ShopeePay", type: "E_WALLET", protected: false, balanceIdr: "175000", openedAt: null, archivedAt: null },
  { id: "w-cash", name: "Cash", type: "CASH", protected: false, balanceIdr: "480000", openedAt: null, archivedAt: null },
  { id: "w-save", name: "Emergency Fund", type: "SAVINGS", protected: true, balanceIdr: "4000000", openedAt: null, archivedAt: null },
];

const SAMPLE_TXNS: Transaction[] = [
  {
    id: "t-1",
    type: "EXPENSE",
    purpose: "ORDINARY",
    origin: "MANUAL",
    amountIdr: "25000",
    walletId: "w-shopee",
    walletName: "ShopeePay",
    toWalletId: null,
    toWalletName: null,
    categoryId: "c-food",
    categoryName: "Food",
    description: "Kopi Kenangan",
    effectiveAt: "2026-12-14T02:15:00.000Z",
    recordedAt: "2026-12-14T02:15:00.000Z",
    note: "",
    providers: [],
    reversesId: null,
    replacesId: null,
    feeForId: null,
    reversedById: null,
    replacementId: null,
    activeFeeId: null,
    activeFeeAmountIdr: null,
    canChange: true,
  },
  {
    id: "t-2",
    type: "TRANSFER",
    purpose: "ORDINARY",
    origin: "MANUAL",
    amountIdr: "200000",
    walletId: "w-blue",
    walletName: "BCA Paspor Blue",
    toWalletId: "w-shopee",
    toWalletName: "ShopeePay",
    categoryId: null,
    categoryName: null,
    description: "Top up ShopeePay",
    effectiveAt: "2026-12-14T01:40:00.000Z",
    recordedAt: "2026-12-14T01:40:00.000Z",
    note: "",
    providers: [],
    reversesId: null,
    replacesId: null,
    feeForId: null,
    reversedById: null,
    replacementId: null,
    activeFeeId: null,
    activeFeeAmountIdr: null,
    canChange: true,
  },
  {
    id: "t-3",
    type: "FEE",
    purpose: "ORDINARY",
    origin: "GMAIL",
    amountIdr: "1000",
    walletId: "w-blue",
    walletName: "BCA Paspor Blue",
    toWalletId: null,
    toWalletName: null,
    categoryId: "c-fee",
    categoryName: "Bank Fee",
    description: "Transfer admin fee",
    effectiveAt: "2026-12-14T01:40:00.000Z",
    recordedAt: "2026-12-14T01:40:00.000Z",
    note: "",
    providers: ["BCA"],
    reversesId: null,
    replacesId: null,
    feeForId: "t-2",
    reversedById: null,
    replacementId: null,
    activeFeeId: null,
    activeFeeAmountIdr: null,
    canChange: false,
  },
];

type Screen = "coldLaunch" | "home" | "activity" | "walletDetail" | "plan" | "wealth" | "notifications" | "settings" | "assistant" | "profile";
type Mode = "skeleton" | "ready" | "empty" | "error";

export function ExperienceHarnessClient() {
  const [screen, setScreen] = useState<Screen>("home");
  const [mode, setMode] = useState<Mode>("skeleton");
  const [refreshing, setRefreshing] = useState(false);
  const [activeWalletId, setActiveWalletId] = useState<string>(SAMPLE_WALLETS[0].id);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [moneyVal, setMoneyVal] = useState("5974000");

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--ink)] p-4 sm:p-6">
      <NetworkOverlay refreshing={refreshing} />
      <div className="mx-auto grid max-w-[960px] gap-4">
        <header className="b-card-s grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Development-only test harness (isolated fixtures)</p>
              <h1 className="serif text-3xl text-[var(--ink)]">Experience 2.0 Fidelity Harness</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="b-btn text-xs"
                data-variant={refreshing ? "primary" : "ghost"}
                onClick={() => setRefreshing((v) => !v)}
              >
                {refreshing ? "Refreshing: ON" : "Refreshing: OFF"}
              </button>
              <button
                type="button"
                className="b-btn text-xs"
                data-variant="secondary"
                onClick={() => setMoneyVal((v) => (v === "5974000" ? "7474000" : "5974000"))}
              >
                Roll money
              </button>
              <button
                type="button"
                className="b-btn text-xs"
                data-variant="primary"
                onClick={() => setSheetOpen(true)}
              >
                Open sheet
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Destination">
            {(["coldLaunch", "home", "activity", "walletDetail", "plan", "wealth", "notifications", "settings", "assistant", "profile"] as const).map((s) => (
              <button
                key={s}
                type="button"
                className="b-btn text-xs"
                data-variant={screen === s ? "primary" : "ghost"}
                onClick={() => setScreen(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Presentation state">
            {(["skeleton", "ready", "empty", "error"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className="b-btn text-xs"
                data-variant={mode === m ? "primary" : "ghost"}
                onClick={() => setMode(m)}
              >
                {m}
              </button>
            ))}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[440px]" data-harness-stage={`${screen}:${mode}`}>
          {mode === "error" ? (
            <ErrorCard title="Section couldn’t load" onRetry={() => setMode("ready")} />
          ) : mode === "empty" ? (
            <EmptyCard title="Nothing here yet" description="Isolated empty state preview for layout verification." />
          ) : mode === "skeleton" ? (
            <>
              {screen === "coldLaunch" && <ShellLoadingFrame />}
              {screen === "home" && <HomeRouteSkeleton />}
              {screen === "activity" && <ActivityRouteSkeleton />}
              {screen === "walletDetail" && <WalletDetailRouteSkeleton />}
              {screen === "plan" && <PlanRouteSkeleton />}
              {screen === "wealth" && <WealthRouteSkeleton />}
              {screen === "notifications" && <NotificationsRouteSkeleton />}
              {screen === "settings" && <SettingsRouteSkeleton />}
              {screen === "assistant" && <AssistantRouteSkeleton />}
              {screen === "profile" && <ProfileRouteSkeleton />}
            </>
          ) : (
            <div className="grid gap-4">
              <div className="grid gap-1">
                <p className="eyebrow">Net worth (animated)</p>
                <p className="serif text-[44px] leading-none">
                  <AnimatedMoney valueIdr={moneyVal} />
                </p>
              </div>
              <WalletStack
                wallets={SAMPLE_WALLETS}
                activeWalletId={activeWalletId}
                onSelectWallet={setActiveWalletId}
                onOpenWallet={() => setScreen("walletDetail")}
              />
              <ReceiptStrip
                transactions={SAMPLE_TXNS}
                timeZone="Asia/Jakarta"
                onSelect={() => setSheetOpen(true)}
              />
            </div>
          )}
        </main>
      </div>

      <BottomSheet open={sheetOpen} title="Sample financial sheet" onClose={() => setSheetOpen(false)}>
        <div className="grid gap-3">
          <p className="sub">Drag the handle downward or press Escape to test spring dismissal.</p>
          <button type="button" className="b-btn" data-variant="primary" onClick={() => setSheetOpen(false)}>
            Done
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
