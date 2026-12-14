# Component & Route Mapping (Existing → Direction B)

Every existing route and UI component is mapped to its Direction B disposition: **Preserve**, **Restyle**, **Replace**, **Consolidate**, or **Remove** (only after verified replacement).

## 1. Route Mapping

| Existing Route | Disposition | Direction B Target | Notes |
| --- | --- | --- | --- |
| `src/app/layout.tsx` | Restyle | Direction B root (`lang="en"`, Instrument Serif + Geist, `#171513` theme-color) | Preserve `<PwaRuntime />` and manifest link. |
| `src/app/(app)/layout.tsx` | Replace | Direction B 3-column desktop / mobile clasp shell + persistent wallet desk data | Preserve `requireAccount()`, `FinancialQueryProvider`, `NotificationRuntime`, `ProtectedPageRecovery`, `GmailAppOpen`. |
| `/home` | Replace | Direction B Home editorial composition + Mobile Physical Card Stack | Preserve ledger-backed `HomeDashboard` + primary goal + onboarding link. |
| `/activity` | Replace | Direction B Wallet Detail + Gmail Sync + Review Tickets + Receipt-Strip Timeline | Preserve `?tab=wallets`, `?tab=sync`, `?entry=add|transfer`, `?walletId=`, and all filters/pagination. |
| `/activity/wallets/[id]` | Replace | Expanded Physical Card + Metadata + Reconciliation + Scoped Receipt Strip | Preserve deep link and reconciliation workflow. |
| `/activity/transactions/[id]` | Replace | Direction B Transaction Detail view (matching `.sh-tx` sheet) | Preserve notification/direct deep link and correction/reversal flows. |
| `/plan` | Replace | Direction B Plan (Daily Allowance, Segmented Budget Meter, Coin-Stack Envelopes, SVG Daily Bars, Protected Savings) | Preserve M2 budget policy, reservations, and period history. Do not add M6. |
| `/wealth` | Replace | Direction B Wealth (Net Worth Journey SVG, Milestone Map, Projection Settings, Emergency Fund, Goals, Contributions) | Preserve M4 goals, deterministic projection, and 6/12m history. Do not add M7 return sliders. |
| `/wealth/goals/[id]` | Restyle/Replace | Direction B Goal Detail with allocate/release/contribute bottom sheets | Preserve atomic cash claim & contribution flows. |
| `/assistant` | Restyle | Direction B Unavailable State (no fake chat mock) | Explicitly state M8 Assistant is not yet available. |
| `/notifications` | Replace | Direction B Notification Center (swipe + button dismiss, unread badge, deep links) & Preferences (`?view=settings`) | Preserve Web Push subscription and privacy defaults. |
| `/notifications/open/[id]` | Preserve | Authenticated server redirect resolver | Keep intact. |
| `/settings` & `/profile` | Replace | Direction B Settings cards (Privacy toggle, Notifications, Gmail, Devices, Install Guide, Financial Prefs, Disclaimer, Logout) | Preserve all `SettingsCard` groups, `InstallHelp`, `LogoutButton`. |
| `/login`, `/onboarding` | Restyle | Direction B Warm Graphite Auth & Staged Setup | Preserve auth security, opening wallet creation, no public signup. |
| `/tentang`, `/gmail/privacy` | Restyle (light) | English-consistent public disclosure pages | Preserve public HTTP 200 and Google OAuth verification content. |

## 2. Component Mapping

| Existing Component | Disposition | Replacement / Action | Milestone |
| --- | --- | --- | --- |
| `src/app/globals.css` | Replace | Direction B token system + material utilities + `.skm` skeleton rules | E1 |
| `src/components/ui/primitives.tsx` | Replace | Direction B UI primitives (`Surface`, `Button`, `IconButton`, `Field`, `SegmentedControl`, `Switch`, `Toast`, `StatusPill`, `EmptyState`, `ErrorCard`, `SkeletonSlot`, `AnimatedMoney`) | E1 |
| `src/components/shell.tsx` | Replace | `WalletShell` (Desk surface, Mobile `WalletClaspDock` + Arc Menu, Desktop `112px` Rail + `412px` Persistent `WalletDeskPane`) | E2 |
| `src/modules/ledger/activity/interaction.tsx` (`Sheet`) | Replace | `BottomSheet` (spring entrance, drag-to-dismiss, Esc, focus trap/restore, dirty-form guard, `visualViewport` lift) | E1 / E3 |
| `src/modules/ledger/activity/interaction.tsx` (`useLedgerAction`) | Preserve + Enhance | Keep `Idempotency-Key`, duplicate lock, query invalidation; localize errors to natural English; distinguish uncertain network failure from confirmed no-op | E1 / E3 |
| `src/components/financial-query.tsx` | Preserve + Enhance | Configure explicit cache defaults + add wallet/activity/notification query key helpers | E2 |
| `src/modules/ledger/wallets/wallet-forms.tsx` | Replace UI / Preserve API | Physical `WalletCard` (7 variants + default), `WalletStack` (felt pocket + drag + buttons + keyboard), Create/Edit/Archive/Reconcile sheets | E3 |
| `src/modules/ledger/activity/activity-pane.tsx` | Replace | `ReceiptStripTimeline`, `WalletActivityView`, scope toggle, filter chips, real cursor pagination (`Load more`) | E3 |
| `src/modules/ledger/activity/transaction-form.tsx` | Replace | Direction B `AddEntrySheet` (4-type segmented picker, serif IDR input, mini-card wallet picker, category chips, edit/correction/reversal) | E3 |
| `src/modules/ledger/activity/category-form.tsx` | Restyle | Direction B Category management sheet | E3 |
| `src/modules/gmail/review/sync-pane.tsx` & `review-sheet.tsx` | Replace UI / Preserve API | Direction B `GmailSyncCard` + paper `ReviewTicket` queue with contextual `"Posting…"` / `"Rejecting…"` + stamp feedback | E3 / E6 |
| `src/modules/budget/dashboard/home.tsx` | Replace | Direction B `HomeExperience` (Net Worth + Spendable/Protected split, Mobile Card Stack slot, Daily Allowance tray, 4 Quick Actions, Primary Target beads, Insights, Recent 4 on Receipt Paper) | E4 |
| `src/modules/budget/dashboard/chart.tsx` | Consolidate / Replace | Pure inline SVG Direction B charts (Daily Spending Bars, Net Worth Actual vs. Estimate Journey, Contributions Bars) + accessible `<details>` data table | E4 / E5 |
| `src/modules/budget/budget-page.tsx` | Replace | Direction B `PlanExperience` (Allowance card, Segmented Budget Meter, Coin-Stack Envelopes with ≥85% warning, Daily Bars SVG, Protected Savings, Policy & Reservation sheets) | E5 |
| `src/modules/goals/wealth.tsx` | Replace | Direction B `WealthExperience` (Net Worth Journey SVG, 5-node Milestone Map, Deterministic Projection Settings, Emergency Fund coverage, Goals list, Contributions bars, confirmed milestone celebration) | E5 |
| `src/modules/notifications/client/*` | Replace UI / Preserve Runtime | Direction B Notification Center + Preferences + `NotificationBell` badge on dock/header; preserve `NotificationRuntime`, `ProtectedPageRecovery`, push subscription lifecycle | E2 / E6 |
| `src/modules/account/auth/*` & `settings/*` | Restyle + English | Direction B Login, Onboarding, Settings, Profile, `LogoutButton`; update `format.ts` & `presentation.ts` to `Rp6.500.000` / `14 Dec 2026` / English | E1 / E6 |
| `src/modules/pwa/runtime.tsx` & `public/offline.*` | Restyle + English | Direction B warm graphite offline privacy screen & update banner; preserve strict offline concealment and SW cache list | E6 |
