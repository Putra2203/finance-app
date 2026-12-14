# Component-Matched Loading & Async State Architecture

## 1. Presentation-State Contract

Every asynchronous widget consumes a typed presentation state (`src/lib/loading/types.ts`):

```ts
export type ContentState = "pending" | "ready" | "empty" | "error";

export interface AsyncOverlayState {
  isRefreshing: boolean; // background revalidation (orthogonal to content)
  isOffline: boolean;    // connectivity status (orthogonal to content)
}
```

### Strict Rules
1. **Skeleton ≠ Empty ≠ Error ≠ Offline**: Never use a skeleton for empty data or failed requests.
2. **No false zero balances**: Pending monetary slots render width-matched transparent placeholders (`Rp000.000` for daily allowance, `Rp0.000.000` for monthly/wallet amounts, `Rp00.000.000` for net worth/spendable/protected) and never mount real private values in the DOM during loading or privacy states.
3. **No artificial delays**: Skeletons render strictly from real React Suspense / TanStack Query `isPending` states—never `setTimeout` simulations.
4. **No replay on cached visits**: When TanStack Query or SSR holds valid cached data, render `ready` immediately. Background refetches display only the non-destructive hairline + `"Updating…"` pill overlay (`.net-ov`), never replacing valid content with skeletons.
5. **No full-app blocking**: Each widget manages its own `pending` / `error` / `empty` boundary with localized retry (`"Try again"`). Route-level `loading.tsx` files mirror the exact Direction B screen skeleton layout.

## 2. Shared-Geometry Skeleton Architecture

To guarantee **0px layout shift** between skeleton and loaded states without duplicating markup:

- **Shared structural wrapper (`SkeletonBoundary`)**:
  - Applies `.skm`, `inert`, `aria-busy="true"`, and a polite `<span className="sr-only" role="status">Loading {label}</span>` when `status === "pending"`.
  - Renders the **exact same component layout** with static headings/labels (`.keep`, `.eyebrow`, `<dt>`, `<h2>`) preserved and data leaves masked via `SkeletonSlot` (which omits real data and renders width-matched transparent placeholder text).
  - For charts (`spendChart`, `projection`), keeps SVG `viewBox`, axes, and gridlines while hiding data bars/paths and displaying a pulsing `.plot-sk` well.
  - For physical wallet cards (`WalletCard`), renders `.wcard.is-sk` with exact `1.586` aspect ratio, muted warm-leather filter, chip/icon silhouettes, and brand/name/balance/type bars in exact `cqw` coordinates.
- **Coordinated shimmer**:
  - Uses Direction B tokens (`--sk-base: rgba(255,232,200,.085)`, `--sk-hi: rgba(255,222,180,.22)`, `--sk-angle: 112deg`, `--sk-dur: 2.8s`, `--sk-r: 9px`; paper variant `--sk-base: rgba(70,48,24,.12)`, `--sk-hi: rgba(255,255,255,.65)`).
  - Transform-only (`translateX(-110%) → translateX(110%)`) with vertical phase lag (`--sk-delay`) calculated once on mount/pending entry so shimmer sweeps as one calm diagonal wave across the viewport.
  - Static (`animation: none`) under `prefers-reduced-motion: reduce`.

## 3. Mandatory Component Skeleton Matrix (22 Keys)

| Key | Screen(s) | Skeleton Geometry | Empty State | Error State |
| --- | --- | --- | --- | --- |
| `netWorth` | Home, Wealth | Masked serif `Rp00.000.000` bar | Keeps headline | Retryable leather error card |
| `spendable` | Home | Masked `<dd>` bars; `Spendable` / `Protected savings` labels kept | Keeps split | Retryable `.cmp-err` |
| `allowance` | Home, Plan | Masked `Rp000.000` + full tray sweep | `"No budget this cycle"` | Retryable `.cmp-err` |
| `target` | Home | Masked `%` + full bead bar | `"Set a primary goal"` | Retryable `.cmp-err` |
| `insights` | Home | Masked alert/insight rows | `"No insights yet"` | Retryable `.cmp-err` |
| `cards` | Home, Activity | `.wcard.is-sk` inside felt pocket `.mat` + masked `.ctl` | `"No wallets yet"` | Retryable `.cmp-err` |
| `walletDetail` | Activity / Wallet Detail | Masked header pill / title + role + balance | Redirect / empty state | Retryable `.cmp-err` |
| `gmail` | Activity, Settings | Masked sync status text + button | `"Gmail isn't connected"` | Retryable `.cmp-err` |
| `review` | Activity | Masked paper `.rv` ticket(s) | `"Nothing to review"` | Retryable `.cmp-err` |
| `history` | Home, Activity | Masked paper receipt rows; `Load more` appends 3 `.skrows` | `"No transactions yet"` | Retryable `.cmp-err` |
| `txDetail` | Transaction Sheet / Route | Masked `.tx-hero` + `.kv` rows | — | Retryable `.cmp-err` |
| `budget` | Plan | Single-bar `.seg-meter` + masked Spent/Remaining | `"No budget this cycle"` | Retryable `.cmp-err` |
| `categories` | Plan | Masked `.env` amounts + coin trays | `"No categories yet"` | Retryable `.cmp-err` |
| `spendChart` | Plan | SVG grid/axes kept + `.plot-sk` well | `"Nothing to chart yet"` | Retryable `.cmp-err` |
| `projection` | Wealth | SVG grid/axes kept + `.plot-sk` well (re-masks chart on assumption save) | `"No journey yet"` | Retryable `.cmp-err` |
| `milestones` | Wealth | Masked 5 circular nodes, track fill hidden | `"Your first milestone is Rp10M"` | Retryable `.cmp-err` |
| `emergency` | Wealth | Masked coverage months + tray | `"No emergency fund yet"` | Retryable `.cmp-err` |
| `goals` | Wealth | Masked goal rows + contribution bars | `"No goals yet"` | Retryable `.cmp-err` |
| `notifications` | Notifications | Masked notification rows | `"All caught up"` | Retryable `.cmp-err` |
| `settings` | Settings | Masked async Gmail / Devices rows | — | Retryable `.cmp-err` |
| `form` | All Financial Sheets | Contextual `"Saving…"` / `"Posting…"` / `"Rejecting…"` / `"Updating…"` + button progress bar; inputs disabled | — | Inline alert; distinguishes confirmed no-op vs. uncertain network failure |
| `route` | App Router `loading.tsx` | Screen-matched Direction B skeleton shell | — | Route `error.tsx` with retry |
