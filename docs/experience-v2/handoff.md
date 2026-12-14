# Experience 2.0 Session Handoff

## Current State

- **Branch**: `main` (local fidelity correction F0–F4 uncommitted, not deployed).
- **Fidelity Verdict**: **`EXPERIENCE FIDELITY READY WITH CONDITIONS`** — see [FIDELITY_CORRECTION_REPORT.md](FIDELITY_CORRECTION_REPORT.md) and [RELEASE_REPORT.md](RELEASE_REPORT.md).
- **Resolved in F0–F4 Fidelity Correction**:
  - Neutral non-Home parent `(app)/loading.tsx` + complete per-route Direction B skeletons reusing `<WalletCard skeleton />` and matching SVG chart viewBoxes.
  - `WalletStack` first-load fan-out, mouse 3D tilt, GPU `useMotionValue` drag physics, and FLIP origin capture; `ExpandedWalletCard` cross-route FLIP entrance + mobile scroll-linked sticky pill; `WalletClaspDock` clasp-origin arc (`22ms` stagger).
  - Isolated dev-only `/dev/experience-harness` (`notFound()` in prod) verified in Chrome DevTools (`1.586` 0px card skeleton drift, 7/7 route skeletons 0 overflow, 0 console errors).
  - Verified `npm run lint` PASS, `npm run typecheck` PASS, `npm run test` PASS (7 files, **60/60** tests), and `npx next build --webpack` PASS (**45/45** routes).

## Remaining Conditions Before Step 12 (Final Production Release)

1. Start local Supabase and run `npm run test:integration` and `npm run test:e2e` (plus live `next start` CSP check).
2. Confirm the Physical iPhone 12 PWA checklist in [RELEASE_REPORT.md](RELEASE_REPORT.md#5-physical-iphone-12-owner-verification-checklist-open).
