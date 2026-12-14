# Experience 2.0 — Fidelity Audit (F0)

**Date:** 2026-12-14  
**Reference:** `design-exploration/b-wallet/{index.html,b.css,b.js}`, `design-exploration/shared/{shared.css,shared.js}`, `design-exploration/B-SPEC.md`  
**Installed stack:** Next.js `16.5.1`, React `19.3.1`, Motion `15.0.2`, Tailwind CSS `4.3.5`, TypeScript `6.0.3`

---

## 1. Confirmed Root Causes

1. **Parent-level `loading.tsx` masking route identity:** Originally `src/app/(app)/loading.tsx` was the sole Suspense boundary for all protected routes (`/home`, `/activity`, `/plan`, `/wealth`, `/notifications`, `/settings`, and nested detail routes). Because every page is an `async` Server Component awaiting Supabase queries, Next.js rendered that single generic fallback on every route transition; meanwhile, client components mounted with `initial` SSR props already in `ready` state, so their internal `SkeletonBoundary` states rarely appeared. Even after adding route-specific `loading.tsx` files, `src/app/(app)/loading.tsx` still rendered `HomeRouteSkeleton` as a parent fallback (violating the rule that a parent fallback must not show Home-specific financial content for other routes).
2. **Duplicated vs. shared structural skeleton primitives:** `route-skeletons.tsx` recreated card/metric markup separately from the real components rather than sharing reusable structural wrappers (e.g., physical card artwork skeleton, receipt row geometry, budget meter, and milestone map) and missed `/assistant/loading.tsx` and `/profile/loading.tsx`.
3. **Physical Wallet Stack missing prototype's signature 3D & entrance physics:**
   - Missing first-load card fan-out (`fan: 0 -> 1` with `springs.lively` in `b.js:177`).
   - Missing desktop mouse 3D tilt (`--rx`, `--ry`, `perspective: 900px` in `b.js:142`).
   - Missing cross-route FLIP card-expansion continuity (`b.js:78-84`) when opening `/activity/wallets/[id]` from the front wallet card on mobile.
   - Missing mobile Wallet Detail scroll-linked header collapse pill (`.dt-card` scales/fades while sticky `.pill` with color swatch + name + balance reveals in `b.js:199-201`).
4. **Wallet Clasp Dock arc origin mismatch:** The mobile arc items animated from a flat `(-12px, 22px)` offset instead of the prototype's exact clasp-origin vector (`translate(calc(var(--arc-x) * -1), calc(56px + var(--arc-idx) * 10px)) scale(0.72)` with `22ms` bottom-to-top stagger and `cubic-bezier(0.2, 1.2, 0.3, 1)` in `b.js:347`).
5. **No isolated development-only Experience Test Harness:** There was no deterministic dev-only route to inspect `pending` / `ready` / `empty` / `error` / `refresh` / `offline` / `reduced-motion` states side-by-side and measure skeleton-to-loaded bounding boxes without touching real financial data.

---

## 2. Findings by Severity

| ID | Severity | Area | Finding | Required Correction |
| --- | --- | --- | --- | --- |
| F-01 | **P1** | Loading Architecture | Parent `src/app/(app)/loading.tsx` renders `HomeRouteSkeleton` for non-Home fallback routes; `/assistant` and `/profile` lack dedicated `loading.tsx`. | Replace `(app)/loading.tsx` with a neutral non-Home Direction B skeleton; add `/assistant/loading.tsx` and `/profile/loading.tsx`; align all route skeletons with shared Direction B geometry (`WalletCard skeleton`, `ReceiptStrip` parchment grid, `Plan` SVG axes, `Wealth` journey SVG). |
| F-02 | **P1** | Physical Wallet Stack | Missing initial fan-out spring (`0 -> 1`), desktop 3D pointer tilt (`--rx`/`--ry`), and smooth `WalletCard` artwork fidelity in skeleton mode (missing `wc-nfc` / `wc-wave` / `wc-lock` / `wc-qr` in skeleton cards). | Upgrade `WalletStack` with first-mount `fan` spring (`springs.lively`), mouse-only 3D tilt (`perspective: 900px`), and use the real `WalletCard` component with `skeleton={true}` in both `WalletStack` and `route-skeletons.tsx` so skeleton and loaded card geometry cannot drift. |
| F-03 | **P1** | Wallet Card Expansion | Tapping the front wallet card on mobile navigates to `/activity/wallets/[id]` without spatial FLIP continuity, and scrolling Wallet Detail does not collapse the card into a sticky pill. | Store click origin rect in `ExperienceContext` (`walletFlipOrigin`), run a `springs.lively` FLIP entrance on the expanded `WalletCard` in `ActivityPane` (bypassed on direct deep links and reduced motion), and add the scroll-linked sticky wallet pill on mobile. |
| F-04 | **P1** | Wallet Clasp Dock | Arc expansion origin vector and stagger did not match `b.js:347` (`22ms` stagger from clasp origin `calc(var(--arc-x) * -1)`). | Update `wallet-clasp-dock.tsx` and `globals.css` `@keyframes b-arc-in` to originate from the clasp with exact `--arc-x` inversion, `22ms` stagger, and `cubic-bezier(0.2, 1.2, 0.3, 1)`. |
| F-05 | **P2** | Receipt Strip | Ensure receipt paper emergence only runs on initial mount / wallet switch and never replays on pagination ("Load more") or background refresh. | Key `.b-strip` animation strictly by `walletId ?? "all"` and disable replay on append/refresh. |
| F-06 | **P2** | Verification Harness | No dev-only harness exists to deterministically verify all async states, skeleton bounding boxes, and signature interactions in Chrome DevTools. | Add `/dev/experience-harness` gated strictly to `process.env.NODE_ENV !== "production"` (returns `notFound()` in production). |
| F-07 | **P3** | Micro-interactions | Plan/Wealth progress trays and segmented meters should smoothly transition width changes (`0.6s cubic-bezier(0.2, 0.8, 0.2, 1)`) without replaying from zero on routine rerenders. | Verify CSS transition on `.b-tray-fill` and `.b-coin-fill` respects `prefers-reduced-motion`. |

**P0 Financial / Security Regressions Found:** **0** (Balanced PostgreSQL ledger, RLS, auth, Gmail OAuth/dedup, Web Push, SW cache privacy, and CSP remain untouched).
