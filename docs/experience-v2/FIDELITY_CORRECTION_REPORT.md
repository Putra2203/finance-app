# Experience 2.0 — Fidelity Correction Report (F0–F4)

**Date:** 2026-12-14  
**Design Direction:** Direction B — Neo Physical Wallet  
**Verdict:** **STRUCTURAL LOADING READY WITH CONDITIONS**

---

## 0. Follow-up Structural Containment & Cold-Launch Correction

- **`SkeletonBoundary` architecture (`src/lib/loading/skeleton.tsx`):** Separated outer `className` (visibility/grid placement such as `min-[800px]:hidden`) from `contentClassName` (inner grid/flex layout applied directly to the `inert` children container in both `pending` and `ready` states) with `min-w-0 max-w-full` on both wrappers.
- **Responsive `SkeletonSlot` variants (`src/lib/loading/skeleton.tsx`, `src/app/globals.css`):** Added fluid `variant="line"` (percentage width) and `variant="multiline"` (2–3 line stack) to eliminate `white-space: nowrap` long dummy strings pushing CSS Grid `min-width: auto` beyond narrow mobile viewports. Added `grid-template-columns: minmax(0, 1fr); min-width: 0;` to `.b-view-pad`, `.b-content`, `.b-env`, and `min-width: 0; max-width: 100%;` to `.b-card-s`, `.b-deck`, `.b-hist`, `.skm`.
- **Destination-safe cold-launch shell (`src/app/loading.tsx`, `ShellLoadingFrame`):** Replaced the single `auth-frame` card with a neutral Direction B `ShellLoadingFrame` (`.b-shell-root`, `.b-desk`, `.b-shell`, desktop `112px` rail + `412px` wallet desk pane at `>=800px`, mobile header, `NeutralRouteSkeleton`, and non-interactive collapsed `.b-dock`) without displaying Home-specific financial structures during non-Home hard refreshes.
- **9-Viewport Playwright Overflow Matrix (Chromium, 99/99 PASS):** `320x568`, `360x800`, `375x667`, `390x844`, `430x932`, `768x1024`, `799x900`, `800x900`, and `1440x900` all passed **11/11** (`coldLaunch` + 9 route skeletons + `ready`) with **0px horizontal overflow** and **0 console errors**.
- **Unit Regression Tests:** Expanded to **61/61** Vitest tests (`SkeletonBoundary` `contentClassName` placement, `SkeletonSlot` `line`/`multiline` privacy masking, `NeutralRouteSkeleton` non-Home assertion).
- **Evidence:** `test-results/f4-followup/{home-skeleton-320,home-skeleton-390,home-ready-320,home-ready-390,plan-skeleton-390,coldLaunch-skeleton-390}.png`.

---

## 1. Confirmed Root Causes

1. **Parent `loading.tsx` masking destination identity:** `src/app/(app)/loading.tsx` previously served as a single generic fallback (and later rendered `HomeRouteSkeleton`) across protected routes, while `async` Server Components awaited Supabase before mounting client components directly in `ready` state.
2. **Duplicated card skeleton markup & missing route fallbacks:** Physical wallet card skeletons duplicated card artwork markup instead of reusing `<WalletCard skeleton />`, and `/assistant` and `/profile` lacked dedicated `loading.tsx` boundaries.
3. **Missing signature prototype physics (`b.js`):**
   - `WalletStack` lacked initial card fan-out (`springs.lively`), desktop mouse 3D tilt (`--rx`/`--ry`, `perspective: 900px`), and cross-route FLIP origin capture.
   - Wallet Detail (`/activity/wallets/[id]`) lacked FLIP card expansion continuity and mobile scroll-linked sticky collapse pill (`.b-dt-pill`).
   - `WalletClaspDock` mobile arc items did not originate from the clasp vector (`calc(var(--arc-x) * -1)`) with `22ms` bottom-to-top stagger.
4. **No dev-only Experience Test Harness:** Needed an isolated, production-blocked harness (`NODE_ENV !== "production"`) to deterministically inspect all async states and measure skeleton-to-loaded geometry.

---

## 2. Findings Resolved by Severity

- **P0 (Financial / Security):** 0 regressions found. Ledger, RLS, Auth, Gmail sync, Web Push, SW cache privacy, and strict CSP remain untouched.
- **P1 (4 resolved):**
  - `F-01`: Replaced `src/app/(app)/loading.tsx` with neutral `NeutralRouteSkeleton`; added dedicated `loading.tsx` for every destination (`home`, `activity`, `activity/wallets/[id]`, `activity/transactions/[id]`, `plan`, `wealth`, `wealth/goals/[id]`, `notifications`, `settings`, `assistant`, `profile`); reused `<WalletCard skeleton />` inside `src/lib/loading/route-skeletons.tsx`; aligned Plan (`340x160`) and Wealth (`340x210`) SVG skeleton viewBoxes.
  - `F-02`: Upgraded `WalletStack` with first-mount card fan-out (`springs.lively`), mouse-only 3D tilt (`--rx`, `--ry`), GPU-compositor `useMotionValue` + `useTransform` drag physics (0 React re-renders per frame), and FLIP origin capture.
  - `F-03`: Built `ExpandedWalletCard` (`src/modules/ledger/wallets/expanded-wallet-card.tsx`) with cross-route FLIP spring entrance (`springs.lively`, direct deep links unaffected) and mobile scroll-linked sticky collapse pill (`.b-dt-pill`).
  - `F-04`: Upgraded `WalletClaspDock` mobile arc expansion to exact prototype clasp-origin vector (`calc(var(--arc-x) * -1)`, `22ms` stagger, `cubic-bezier(0.2, 1.2, 0.3, 1)`).
- **P2 (2 resolved):**
  - `F-05`: Keyed `ReceiptStrip` `.b-strip` by `walletId ?? "all"` so pagination/background refresh never replays paper emergence; fixed `.b-tx-m` skeleton spacing to match loaded row height.
  - `F-06`: Created dev-only `/dev/experience-harness` (`notFound()` in production) with isolated fixtures for deterministic inspection of all states.

---

## 3. Browser Visual, Motion & Skeleton Geometry Results

Verified live in Chrome DevTools against both the Direction B prototype (`design-exploration/b-wallet/index.html`) and the isolated dev harness (`/dev/experience-harness`):

| Metric / Check | Skeleton | Loaded | Result |
| --- | --- | --- | --- |
| Physical `WalletCard` aspect ratio | `1.586` (`412 × 260`) | `1.586` (`412 × 260`) | **PASS (0px drift)** |
| All 7 route skeletons (`home`, `activity`, `walletDetail`, `plan`, `wealth`, `notifications`, `settings`) | `.skm` active, `overflowX: false` | — | **PASS (7/7)** |
| `WalletStack` swap (`Next wallet`) | — | `BCA Paspor Blue` → `ShopeePay` | **PASS** |
| `BottomSheet` spring dialog | — | `role="dialog"` opens & exits cleanly | **PASS** |
| Console / CSP errors on harness | `0` | `0` | **PASS** |

**Captured Evidence (local workspace `test-results/f4/`, gitignored):**
- `test-results/f4/prototype-home-390.png`
- `test-results/f4/harness-home-skeleton-390.png`
- `test-results/f4/harness-home-ready-390.png`

---

## 4. Automated Verification Results

- `npm run lint`: **PASS** (0 errors, 0 warnings)
- `npm run typecheck`: **PASS** (`next typegen && tsc --noEmit`)
- `npm run test`: **PASS** (7 files, **60/60** unit tests, including canonical financial invariant: BCA `Rp5.799.000`, ShopeePay `Rp175.000`, Net worth `Rp5.974.000`, Expenses `Rp26.000`, Protected `Rp4.000.000`, Spendable `Rp1.974.000`)
- `npx next build --webpack`: **PASS** (all routes built cleanly; `/dev/experience-harness` returns `notFound()` in production)
- `npm run test:integration` & `npm run test:e2e`: **NOT RUN** in this pass (local Supabase container intentionally kept stopped per owner preference).

---

## 5. Remaining Release Conditions

1. Run local Supabase integration & Chromium E2E suites (`npx supabase start && npm run test:integration && npm run build && npm run test:e2e && npx supabase stop`).
2. Complete physical iPhone 12 installed-PWA verification checklist (standalone mode, wallet drag physics, clasp dock arc, FLIP card expansion, sticky wallet pill, receipt emergence, keyboard/safe-area handling, reduced motion, notification deep links).
