# Experience 2.0 — Fidelity Correction Plan (F0–F4)

## Phase Sequence

1. **F0 — Experience Fidelity Audit (Complete):** Audited `design-exploration/b-wallet/b.js`, `b.css`, `shared.js`, `shared.css` against production components; logged confirmed root causes and P1–P3 findings in `fidelity-audit.md` and `interaction-matrix.md`.
2. **F1 — Structural Skeleton & Three-Layer Loading Correction:**
   - Replace `src/app/(app)/loading.tsx` with a neutral non-Home `NeutralRouteSkeleton`.
   - Add missing `src/app/(app)/assistant/loading.tsx` and `src/app/(app)/profile/loading.tsx`.
   - Reuse the real `<WalletCard skeleton />` component inside `route-skeletons.tsx` so skeleton card geometry, chip, NFC, wave, and balance slot positions can never drift from loaded cards.
   - Align `PlanRouteSkeleton` SVG axes/gridlines and `WealthRouteSkeleton` journey SVG + 5-node `.b-mmap` with exact rendered viewBoxes.
3. **F2 — Motion Architecture & Lifecycle Correction:**
   - Add `walletFlipOrigin` state to `ExperienceContext` for cross-route FLIP continuity without breaking App Router boundaries or deep links.
   - Ensure `WalletShell` respects `reducedMotion` and never double-animates with child skeletons.
   - Ensure `WalletStack` uses `useMotionValue` + `useTransform` cleanly with first-load `fan` spring (`0 -> 1`, `springs.lively`) and mouse-only 3D tilt (`--rx`, `--ry`).
4. **F3 — Signature Interaction & Mobile Correction:**
   - Upgrade `WalletClaspDock` mobile arc animation to match `b.js:347` clasp origin vector (`calc(var(--arc-x) * -1)`) and `22ms` bottom-to-top stagger.
   - Implement cross-route FLIP card expansion + mobile scroll-linked sticky collapse pill on Wallet Detail (`/activity/wallets/[id]`).
   - Add isolated dev-only `/dev/experience-harness` (`NODE_ENV !== "production"` -> `notFound()` in prod) for deterministic inspection of all states and geometry.
5. **F4 — Browser Visual, Motion, Geometry & Regression Verification:**
   - Inspect both the Direction B prototype and the production app/harness in Chrome DevTools across mobile (`320px`, `390x844`, `430px`) and desktop (`768px`, `800px`, `1440px`).
   - Measure skeleton-to-loaded bounding box deltas across Home, Activity, Wallet Detail, Plan, Wealth, Notifications, and Settings.
   - Run `npm run lint`, `npm run typecheck`, `npm run test` (60/60 + financial invariant), and `npx next build --webpack`.
   - Update all required Experience 2.0 docs and author `docs/experience-v2/FIDELITY_CORRECTION_REPORT.md`.
   - Stop before deployment and wait for owner acceptance.
