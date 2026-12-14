# Compound Experience 2.0 — Release Report

| Field | Result |
| --- | --- |
| Design Direction | **Direction B — Neo Physical Wallet** (locked) |
| Scope | Milestones **E0–E8** (Production frontend transformation on M0–M5 backend) |
| Report Date | 14 Dec 2026 (Asia/Jakarta) |
| Base Commit | `465e98d` (local working tree; not merged or deployed) |
| Release Verdict | **`EXPERIENCE V2 READY WITH CONDITIONS`** |

---

## 1. Visual Fidelity Assessment
- Implemented exact Direction B color palette (`#171513` warm graphite, `#2b2622` leather, `#efe9df` pearl, `#f2ede5` ink, `#a79e93` muted, `#9cc9e8` ice, `#b6a4ff` lavender, `#f0b25a` warning, `#86d6a3`/`#1b6a40` positive-only green, `#ece5d6` receipt paper) in `src/app/globals.css`.
- Self-hosted `Instrument Serif` (display/hero) via `next/font/google` alongside `GeistSans` (UI) and monospace receipt timestamps with `tabular-nums` on all financial values.
- Built ISO/IEC 7810 ID-1 (`1.586`) `cqw`-scaled physical `WalletCard` (7 approved artwork variants + default/liability, original art only, no card numbers/CVV/PIN/official bank logos, non-affiliation disclaimer in Settings), felt-pocket `WalletStack`, mobile `WalletClaspDock` + sinusoidal 7-destination arc menu, desktop `112px` rail + persistent `WalletDeskPane` (`>= 800px`), parchment `ReceiptStrip` emerging from `.b-slit`, coin-stack Category Envelopes, and pure inline SVG Plan & Wealth charts.
- **Condition**: Live multi-viewport Chromium visual comparison screenshots (`320`, `390×844`, `430`, `768`, `800`, `1440`) must be captured and reviewed in a local browser session outside the CLI runner's loopback restriction.

## 2. Motion Quality Assessment
- Centralized `motion/react` spring tokens (`snap 520/38`, `smooth 220/27`, `lively 260/18`, `gentle 90/20`) and durations (`120/200/320/560ms`) in `src/lib/motion/tokens.ts`.
- `AnimatedMoney` transitions only between two known confirmed values within safe integer bounds, never counts up from `0`, and never animates or leaks hidden balances in privacy mode.
- Global `<MotionConfig reducedMotion="user">` + CSS `prefers-reduced-motion: reduce` + `TabVisibilityGuard` (pauses shimmer when backgrounded).
- **Condition**: Runtime 60fps interaction profiling and production CSP verification of `motion/react` under `src/proxy.ts` (`style-src 'self' 'nonce-...'`) must be verified via `npm run build && npm run start` locally.

## 3. Mobile Usability Assessment
- Edge-to-edge `100dvh` + `env(safe-area-inset-*)` layout, `>= 44×44px` touch targets, `visualViewport` keyboard lift in `BottomSheet`, dirty-form discard confirmation, focus trap & restoration, and keyboard/button alternatives for every gesture (`‹`/`›`, dots, `Arrow` keys, `Esc`, explicit `×` buttons).
- **Condition**: Physical iPhone 12 standalone PWA verification remains pending owner confirmation (see Section 9).

## 4. Skeleton Consistency Assessment
- Implemented the 22-key typed presentation-state contract (`pending | ready | empty | error`) orthogonal to `NetworkOverlay` (`Updating…`) in `src/lib/loading/{types,skeleton}.ts` and `.skm` / `.wcard.is-sk` rules in `src/app/globals.css`.
- Width-matched transparent placeholders (`Rp000.000`, `Rp0.000.000`, `Rp00.000.000`) prevent `Rp0` flashes and never mount real private data while pending.
- **Condition**: Automated 0px skeleton-to-loaded bounding-box measurement should be confirmed in the local Chromium E2E run.

## 5. English Localization Assessment
- Complete English-only UI across all interactive pages, navigation, forms, Zod validation schemas, offline screen, manifest, and generic push fallback (`"New activity in Compound."`).
- Consistent formatting verified by unit tests: `Rp6.500.000` (dot grouping, no space after `Rp`, exact `BigInt`), compact `Rp2.8M`, `14 Dec 2026` (`Asia/Jakarta`), `76.9%`.
- Codebase grep confirmed **0** remaining Indonesian UI strings in interactive `.tsx`, `.html`, and `.js` files (preserving the public Google OAuth disclosure at `/gmail/privacy` and user/bank/merchant names).

## 6. Financial Regression Results
- **Passed (Unit)**: All **60/60** Vitest unit tests pass across 7 files, including the canonical E8 financial invariant test (`tests/unit/experience-v2-foundation.test.ts`):
  - BCA `Rp5.799.000`, ShopeePay `Rp175.000`, Net worth `Rp5.974.000`, Income `Rp0`, Expenses `Rp26.000`, Protected savings `Rp4.000.000`, Spendable `Rp1.974.000`.
- Zero financial calculations were duplicated in UI components; all balances and totals originate from PostgreSQL ledger RPCs and domain services.
- **Condition**: Re-run `npm run test:integration` (local Supabase) and `npm run test:e2e` (updating E2E selectors from Indonesian to English without weakening assertions) before production promotion.

## 7. Security Regression Results
- Verified via `git diff --stat supabase/ src/app/api/ src/proxy.ts next.config.ts design-exploration/`: **0** modifications to SQL migrations, API route handlers, RLS, strict CSP (`src/proxy.ts`), `next.config.ts`, or original design references.
- Preserved strict offline privacy concealment (`PwaRuntime`), Service Worker 3-file public cache allowlist (`public/sw.js`), Web Push device binding & generic preview defaults, and `Idempotency-Key` mutation integrity. No offline financial mutation queue was added (DEC-E01).

## 8. Automated Check Results
| Check | Status | Notes |
| --- | --- | --- |
| `npm run lint` | **PASS** | 0 errors, 0 warnings |
| `npm run typecheck` | **PASS** | `next typegen && tsc --noEmit` |
| `npm run test` | **PASS** | 7 files, **60/60** tests passing |
| `npm run build` | **Pending local run** | Blocked in CLI sandbox by Turbopack loopback `connect EPERM 127.0.0.1` |
| `npm run test:integration` | **Pending local run** | Requires local Supabase loopback |
| `npm run test:e2e` | **Pending local run** | Requires local Chromium + English selector updates |

## 9. Physical iPhone 12 Owner Verification Checklist (Not Yet Confirmed)
Do **not** mark passed until confirmed on a physical iPhone 12:
- [ ] Standalone PWA launch from Home Screen (manifest identity, icons, start URL `/home`).
- [ ] Safe areas (`env(safe-area-inset-*)`) & `100dvh` across portrait, landscape, and Safari chrome transitions.
- [ ] Wallet card stack drag physics vs. vertical page scrolling.
- [ ] Wallet Clasp Dock tap, long-press, swipe-up arc menu, and contextual action.
- [ ] Bottom sheet keyboard lift (`visualViewport`), drag-to-dismiss, and dirty-form guard.
- [ ] Skeleton-to-loaded transitions (no layout jump, no `Rp0` flash, smooth shimmer).
- [ ] iOS Reduce Motion disables travel, shimmer, and ambient glow while keeping full functionality.
- [ ] Web Push notification tap opens authenticated destination; offline mode conceals private data.

## 10. Remaining Conditions Before Production Release
1. Run `npm run build && npm run start` locally outside the loopback-restricted sandbox and confirm zero production CSP console violations.
2. Run `npm run test:integration` against disposable local Supabase.
3. Update Playwright E2E selectors (`tests/e2e/m0.spec.ts`–`m5.spec.ts`) from Indonesian to English while preserving all functional assertions, then run `npm run test:e2e` and capture multi-viewport screenshots (`320`, `390×844`, `430`, `768`, `800`, `1440`).
4. Complete the Physical iPhone 12 owner checklist above.

## Verdict

**`EXPERIENCE V2 READY WITH CONDITIONS`** — All E0–E8 implementation work, Direction B craftsmanship, English localization, loading/motion architecture, and 60/60 unit + invariant tests are complete and passing. Final promotion is gated solely on the local loopback-dependent build/integration/E2E verification and physical iPhone 12 owner sign-off listed above.
