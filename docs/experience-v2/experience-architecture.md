# Experience Architecture

## 1. Server / Client Boundary Strategy

Preserve the Next.js App Router modular monolith and keep Client Components strictly scoped to interactive leaves:

- **Server Components (data & auth boundary)**:
  - `src/app/(app)/layout.tsx`: Calls `requireAccount()` and fetches lightweight wallet summary (`readLedger(client, "wallets")`) so the desktop persistent `WalletDeskPane` has real SSR wallet data without an extra client waterfall. Computes English greeting (`Good morning` / `Good afternoon` / `Good evening`) and `14 Dec 2026` date in the account timezone (`Asia/Jakarta`).
  - Route `page.tsx` files (`/home`, `/activity`, `/activity/wallets/[id]`, `/activity/transactions/[id]`, `/plan`, `/wealth`, `/wealth/goals/[id]`, `/notifications`, `/settings`, `/profile`) remain Server Components calling existing domain readers (`readWealth`, `summarize`, `readBudget`, `readLedger`, `listTransactions`, `ownerRpc`, `ownerNotice`).
- **Client Components (interactive islands)**:
  - `WalletShell` (responsive shell, `WalletClaspDock`, desktop `WalletDeskPane`, `PrivacyProvider` for balance masking, `ToastProvider`).
  - `WalletStack` & `WalletCard` (drag physics, keyboard/button controls, shared-layout transition).
  - Feature experiences (`HomeExperience`, `ActivityExperience`, `PlanExperience`, `WealthExperience`, `NotificationCenter`, `SettingsExperience`).
  - `BottomSheet` and financial mutation sheets (`AddEntrySheet`, `TransactionDetailSheet`, `ReviewResolveSheet`, `BudgetPolicySheet`, `GoalContributionSheet`).
  - Never wrap the entire app into a single client-side SPA router: all 7 destinations and detail views remain real Next.js App Router routes preserving browser history, back navigation, deep links, auth redirects, and push notification navigation.

## 2. Responsive Shell Architecture (`800px` Breakpoint)

- **Mobile (`< 800px`)**:
  - Edge-to-edge warm graphite desk (`100dvh`, `env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`).
  - Scrollable `.view` with `padding-bottom: calc(var(--sab) + 120px)` so floating `WalletClaspDock` never obscures content.
  - `WalletClaspDock` fixed at bottom: current destination pill (tap, long-press `420ms`, or swipe up `dy < -20px` opens the sinusoidal 7-destination arc menu) + contextual action pill (`+ Add`, `+ Log expense`, `Mark all read`, etc.).
  - Physical `WalletStack` renders inline inside Home's `.slot-deck` and transitions into `/activity` or `/activity/wallets/[id]`.
- **Desktop (`>= 800px`)**:
  - Three-column CSS Grid shell: `112px` left navigation rail (`dock`) + `412px` persistent `WalletDeskPane` (recessed felt pocket + `WalletStack`) + `minmax(0, 1fr)` scrollable content pane (`max-width: 760px` inner padding).
  - At intermediate widths (`800px–1024px`), `WalletDeskPane` clamps safely (`clamp(320px, 34vw, 412px)`) to prevent horizontal overflow while keeping cards legible via `cqw` container queries.
  - Selecting a wallet in the persistent `WalletDeskPane` while on `/activity` updates the URL query (`?walletId=<uuid>`) or navigates cleanly to `/activity/wallets/<uuid>` so wallet identity survives reloads and navigation.

## 3. Real Wallet Data → Visual Variant Mapping

No fake wallets or duplicate accounts are created. Actual wallets from `GET /api/wallets` / `readLedger(client, "wallets")` map deterministically to visual variants without requiring a schema change:

| Ledger Wallet Metadata (`type`, `protected`, `name`) | Visual Variant |
| --- | --- |
| `type === "BANK"` and name matches `/platinum/i` | `platinum` (BCA Paspor Platinum inspired) |
| `type === "BANK"` and name matches `/gold/i` | `gold` (BCA Paspor Gold inspired) |
| `type === "BANK"` and name matches `/bca|paspor|blue/i` (or default `BANK`) | `blue` (BCA Paspor Blue inspired) |
| `type === "E_WALLET"` and name matches `/shopee/i` | `shopeepay` (ShopeePay inspired) |
| `type === "CASH"` | `cash` (Banknote parchment) |
| `type === "SAVINGS"` or (`protected === true` cash wallet) | `savings` (Emergency Fund / Protected vault) |
| `type === "INVESTMENT"` | `invest` (Mutual Funds / Iridescent navy) |
| `type === "LIABILITY"` | `liability` (Graphite with muted amber/rose edge; clearly labeled Liability) |
| Any other / unmapped wallet | `default` (Warm stitched leather graphite) |

- **Entity identity**: Always keyed by wallet UUID (`wallet.id`), never array index.
- **Counts**: Gracefully handles `0` (empty leather pocket with `Add a wallet` action), `1` (single centered card, prev/next disabled), `2–7` (full stacked pocket + dot picker), and `8+` (scrollable/compact dot indicator + counter `i of N`).
- **Protection semantics**: Emergency fund allocations on unprotected cash wallets remain distinct from dedicated protected wallets, matching [ARCHITECTURE.md](../ARCHITECTURE.md#financial-rules).

## 4. State & Query Coordination

- **Financial source of truth**: Every displayed monetary value originates from PostgreSQL ledger RPCs via SSR initial props or TanStack Query (`financialQueryKey` + scoped keys `["wallets"]`, `["transactions", filters]`, `["gmail-status"]`, `["notifications"]`).
- **Privacy mode**: Stored in client preference (non-sensitive boolean) and exposed via `PrivacyContext`. When enabled, sensitive monetary values are replaced with masked strings (`Rp••••••`) before rendering—never rendered as raw numbers hidden only by CSS opacity/blur.
- **Mutations**: `useLedgerAction` preserves `Idempotency-Key`, duplicate-submission locking, and post-confirmation query invalidation + `router.refresh()`. Balances never update optimistically before server confirmation.
