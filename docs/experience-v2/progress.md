# Experience 2.0 Progress

Direction: **Direction B — Neo Physical Wallet** (locked).  
Baseline commit: `465e98d` (MVP M0–M5 local verified; production online).

| Milestone | Title | Status | Verification Evidence |
| --- | --- | --- | --- |
| **E0** | Experience Audit & Architecture | **Approved** | Audited all routes, 23 client UI files (~2,838 LOC), `globals.css`, `src/proxy.ts` CSP, `public/sw.js`, and all 6 Direction B reference files. Created 13 canonical docs + 9 task briefs (`E0`–`E8`). |
| **E1** | Design System & Motion Foundation | **Approved** | Installed `motion`, self-hosted `Instrument Serif`, Direction B tokens/materials/`.skm` skeletons, motion/loading/sheet/UI primitives, and English `BigInt` formatters. |
| **E2** | Application Shell & Wallet Clasp Dock | **Approved** | Replaced app shell with Direction B `WalletShell`, mobile `WalletClaspDock` + sinusoidal 7-destination arc menu, desktop `112px` rail + persistent `WalletDeskPane` (`>=800px`), `ExperienceProvider`, and Direction B route loading skeleton. |
| **E3** | Physical Wallet & Receipt Activity | **Approved** | Implemented ISO `1.586` physical `WalletCard` (9 variants + skeleton), felt-pocket `WalletStack`, parchment `ReceiptStrip` timeline, Direction B `ActivityPane`, `TransactionForm`, and Gmail `SyncPane` + parchment review tickets. |
| **E4** | Home & Financial Visualization | **Approved** | Transformed `/home` into Direction B editorial composition (Net Worth + Spendable/Protected, mobile `WalletStack`, Daily Allowance tray, 4 Quick Actions, real Cycle Budget ring + Primary Target, Insights, Recent 4 on parchment receipt paper) and restyled `MoneyChart`. |
| **E5** | Plan & Wealth Experience | **Approved** | Rebuilt `/plan` (Segmented Budget Meter, coin-stack Category Envelopes with ≥85% warnings, pure SVG Daily Spending bars, Reservations, Protected Savings) and `/wealth` (pure SVG Actual vs. Estimate journey, 5-node Milestone Map, Goals, M4 deterministic projection). |
| **E6** | Supporting Experiences | **Approved** | Upgraded Notifications Center/preferences, Settings/Privacy/Profile, Assistant unavailable state, Login/Logout, PWA offline privacy screen/manifest/install guide, and error/not-found boundaries. |
| **E7** | Loading & English Consistency Audit | **Approved** | Completed loading & English consistency audit across forms, onboarding, and Zod validation schemas (0 interactive Indonesian UI strings remaining). |
| **E8** | Visual, Motion, Mobile & Financial QA | **Hardened — Ready with conditions** | Passed `npm run lint`, `npm run typecheck`, **60/60** Vitest unit tests (including canonical financial invariant scenario), and **`npx next build --webpack`** (44/44 routes, self-hosted `Instrument Serif`, Proxy middleware intact). Restored per-item `Mark read`/`Mark unread` toggle in `NotificationCenter`, updated all 6 Playwright E2E suites (`m0`–`m5`) to Experience 2.0 English / Direction B selectors, and verified 100% production compatibility (0 migrations/API/CSP/infra changes). Verdict remains **`EXPERIENCE V2 READY WITH CONDITIONS`** pending local Supabase `test:integration`, Chromium `test:e2e`, live `next start` CSP check, and physical iPhone 12 owner confirmation. See [RELEASE_REPORT.md](RELEASE_REPORT.md). |

## Active Blockers & Environment Notes

1. **Owner approval gate**: E1 cannot begin until the owner reviews and approves E0 deliverables and [decisions.md](decisions.md) (especially DEC-E01 through DEC-E09).
2. **Turbopack loopback restriction in sandboxed runner**: `next build` failed with `connect EPERM 127.0.0.1` on Turbopack PostCSS child workers inside the current CLI sandbox. Running `next build`, Playwright E2E, and local Supabase integration tests will require either an environment permitting loopback TCP or configuring `experimental.turbopackPluginRuntimeStrategy: 'workerThreads'` (deferred for owner awareness in E1).
3. **Baseline browser screenshots**: Deferred to local Chromium session outside loopback restriction prior to E2 visual diffing.
