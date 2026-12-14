# Session handoff

## Current state

M0 is complete. M1-01 through M1-03 are implemented and verified locally. M1 added three migrations, scoped ledger commands and exact reads in `src/modules/ledger/domain`, Activity and wallet screens, and the optional opening-balance setup. The approved prototype source is unchanged. Tests used isolated synthetic records and no hosted resources were changed.

See [M1 acceptance](PROGRESS.md#m1-acceptance) for test evidence. V02 is complete in the local owner account. Two wallet openings have observation times, payday is saved, and the owner confirmed that no funds require protection. Use the confirmed wallet openings for ledger reads. Keep the [design specification](DESIGN.md) and [prototype source](../reference/design/) as the frontend reference.

M2-01 and M2-02 are complete. The dashboard and Plan → Anggaran share the ledger-backed summary in `src/modules/budget`. The migration `20261211040000_budget.sql` is applied locally and the owner's first budget is saved. See [M2 acceptance](PROGRESS.md#m2-acceptance) for evidence and [financial rules](ARCHITECTURE.md#financial-rules) for the allowance formula.

M3-01 through M3-04 are implemented and locally tested. The owner database has `20261211050000_gmail.sql`. Activity → Sinkronisasi includes connection state, settings, reviews and run history. Gmail worker and provider code are under `src/modules/gmail`. Read [M3 acceptance](PROGRESS.md#m3-acceptance) for verification and [M3 configuration](DEPLOYMENT.md#m3-gmail-configuration) for consent, callback and scheduling.

The owner verified real Gmail consent and myBCA HTML extraction in the local review queue. The owner corrected the destination through the normal ledger flow. A read-only check verified one active balanced BCA-to-ShopeePay transfer with its original Gmail source and no fee or expense. A successful follow-up sync was also recorded. Confirm transaction time-zone semantics and obtain a sanitized ShopeePay payment format if available. Hosted release still requires V03 approval, unattended refresh beyond seven days and a five-minute scheduled smoke test under V04.

M4-01 and M4-02 are complete locally. The owner database has `20261211060000_goals.sql`. Wealth, Home, Budget and Wallets share ledger cash and protection totals. [M4 acceptance](PROGRESS.md#m4-acceptance) records verification. [Projection formulas](ARCHITECTURE.md#m4-projections) describe timing and rounding.

M5-01 through M5-03 are implemented. The owner-local database has `20261211070000_notifications.sql`. The worker caches only the generic offline shell and approved public icon. The Notification Center and preference screens use the existing app shell. Event generation and delivery are separated. See [M5 acceptance](PROGRESS.md#m5-acceptance) and the [M5 runbook](DEPLOYMENT.md#m5-installation-and-web-push).

**Next task** Continue [MVP Quality Assurance](MVP_RELEASE_QA.md). The owner confirmed production smoke, iPhone push navigation, a disposable restore, and a Gmail run at the three-hour cadence. Record hosted access, platform usage, and remaining device and Gmail checks.

**Experience 2.0 (Direction B — Neo Physical Wallet)** F0–F4 fidelity correction complete locally on `main` (uncommitted, not deployed). Shared-geometry per-route skeletons, neutral parent fallback, `WalletStack` fan-out & 3D tilt, `ExpandedWalletCard` cross-route FLIP + mobile sticky pill, clasp-origin dock arc, and dev-only `/dev/experience-harness` verified live in Chrome DevTools + `lint`, `typecheck`, 60/60 unit tests, and `npx next build --webpack` (45/45 routes). Verdict: **`EXPERIENCE FIDELITY READY WITH CONDITIONS`** — see [docs/experience-v2/FIDELITY_CORRECTION_REPORT.md](experience-v2/FIDELITY_CORRECTION_REPORT.md) before committing/deploying.

## For each session

- Record the milestone and task IDs, status, owned paths, and any interface or migration changes.
- Record tests run and evidence or exact blockers. Keep sample values synthetic.
- Record the next eligible task and what it depends on. Link new decisions to DECISIONS.
- Keep this file focused on the current handoff. Keep historical gates and evidence in PROGRESS.
