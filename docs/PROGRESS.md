# Progress

Planning and independent review are complete. The owner approved M0, and M0 passed its local acceptance checks using real Supabase Auth and PostgreSQL. Hosted deployment and device checks remain subject to the later release gates.

| Gate | Status | Evidence to record |
| --- | --- | --- |
| Planning | Complete | Planning docs and task briefs written. Official platform documentation reviewed. |
| Plan review | Complete | Updated architecture, data/API contracts, security, roadmap, deployment and task briefs for M0–M5 and M7. Recorded decisions and open gates in [PLAN_REVIEW](PLAN_REVIEW.md). Passed document link, prototype hash and synthetic allowance checks. |
| Design reference | Complete | Inspected six source files and reviewed local mobile, desktop and dark-mode renders. References preserved. |
| M0 | Complete | M0-01 through M0-03 implemented. Verified lint, type checking, 6 Vitest tests, production build, clean lockfile install/build without credentials, local Supabase integration, and 4 Playwright tests against the production build. Reviewed mobile and desktop screenshots. |
| M1 | Complete | M1-01 through M1-03 verified locally. The owner completed V02 configuration and confirmed that no funds require protection. |
| M2 | Complete | M2-01 and M2-02 verified locally. The M2 migration is installed and the owner's first budget is saved in the local database. |
| M3 | Waiting for email fixtures | M3-01 through M3-04 are implemented. The owner connected Gmail and verified one real myBCA HTML top-up in the local review queue. The local ledger has one balanced BCA-to-ShopeePay transfer with its Gmail source after owner correction. ShopeePay payment fixtures and hosted acceptance remain open. |
| M4 | Complete locally | Goal lifecycle, atomic cash claims and contributions, emergency coverage, ledger-backed Wealth, and deterministic projection verified. |
| M5 and MVP QA | Production smoke passed, QA in progress | The owner confirmed hosted push delivery and navigation on iPhone. Remaining production checks and evidence are tracked in the [MVP release QA report](MVP_RELEASE_QA.md). |
| M6–M8 | Pending | Planning, portfolio, simulator and deterministic assistant checks. Gemini activation is conditional. |
| M9 | Pending | Security, quota observation, backup and restore rehearsal, production smoke and rollback evidence. |
| Experience 2.0 · E0 | Approved | Direction B (Neo Physical Wallet) audit, conflict resolution, architecture, and E0–E8 task briefs recorded in [docs/experience-v2/progress.md](experience-v2/progress.md). |
| Experience 2.0 · E1 | Approved | Installed `motion`, self-hosted `Instrument Serif`, Direction B tokens/materials/`.skm` skeletons, motion/loading/sheet/UI primitives, and English `BigInt` formatters. |
| Experience 2.0 · E2 | Approved | Replaced app shell with Direction B `WalletShell`, mobile `WalletClaspDock`, desktop `112px` rail + persistent `WalletDeskPane` (`>=800px`), and `ExperienceProvider`. |
| Experience 2.0 · E3 | Approved | Implemented ISO `1.586` physical `WalletCard`, felt-pocket `WalletStack`, parchment `ReceiptStrip`, Direction B `ActivityPane`, `TransactionForm`, and Gmail `SyncPane` + review tickets. |
| Experience 2.0 · E4 | Approved | Transformed `/home` into Direction B editorial composition and restyled `MoneyChart`. |
| Experience 2.0 · E5 | Approved | Rebuilt `/plan` and `/wealth` in Direction B with pure SVG charts, envelopes, milestone map, and M4 deterministic projection. |
| Experience 2.0 · E6 | Approved | Upgraded Notifications, Settings/Privacy/Profile, Assistant unavailable state, Login/Logout, PWA offline privacy screen, and error boundaries. |
| Experience 2.0 · E7 | Approved | Completed loading & English consistency audit (0 interactive Indonesian UI strings remaining). |
| Experience 2.0 · E8 | Hardened — Ready with conditions | Passed lint, typecheck, 60/60 unit tests, and `npx next build --webpack` (44/44 routes). Restored per-item notification read/unread toggle, updated all 6 Playwright E2E specs (`m0`–`m5`) to English/Direction B, verified 0 backend/CSP/migration changes. See [RELEASE_REPORT.md](experience-v2/RELEASE_REPORT.md) (`EXPERIENCE V2 READY WITH CONDITIONS`). |
| Experience 2.0 · F0–F4 | Ready with conditions | Fidelity correction: neutral parent `(app)/loading.tsx`, shared-geometry per-route skeletons reusing `<WalletCard skeleton />`, `WalletStack` fan-out & 3D tilt, `ExpandedWalletCard` cross-route FLIP + mobile sticky pill, clasp-origin `WalletClaspDock` arc, dev-only `/dev/experience-harness`, live Chrome DevTools visual/geometry verification (`1.586` 0px drift, 7/7 route skeletons 0 overflow), `lint` + `typecheck` + 60/60 unit tests + `npx next build --webpack` (45/45 routes) PASS. See [FIDELITY_CORRECTION_REPORT.md](experience-v2/FIDELITY_CORRECTION_REPORT.md) (`EXPERIENCE FIDELITY READY WITH CONDITIONS`). |

## M0 acceptance

| Criterion | Status | Evidence |
| --- | --- | --- |
| Fresh checkout runs with local instructions | Verified | Clean `npm ci` and production build without credentials. Started local Supabase with the migration and ran the application with local configuration. |
| Manually provisioned owner can sign in, edit settings, resume onboarding and sign out | Verified | Production-mode Playwright used a manually provisioned synthetic Auth user with a profile. Profile and theme edits persisted. Logout cleared the cookie and replay to the private API without a session was denied. |
| Public registration is disabled | Verified | Real local Auth returned `signup_disabled` and the app exposes no signup route. |
| Protected screens and API require the active owner | Verified | Playwright checked private routes, same-origin enforcement, anonymous requests and an existing disabled-owner session. Local Supabase tested table/RPC grants, a second user and disabling/deleting with a still-valid JWT. |
| Presets are editable and produce no ledger entry | Verified | Onboarding saved and resumed across a reload. IDR above JavaScript's safe integer range survived the API and database round trip. The M0 schema has no ledger tables. |
| Responsive shell and PWA foundation | Verified locally | Playwright checked 360, 390, 959, 960 and 1440px widths, the 232px desktop rail, navigation, safe-area viewport declaration and manifest icons. Hosted cookies and the installed iPhone remain deployment and M5 checks. |

## M1 acceptance

| Criterion | Status | Evidence |
| --- | --- | --- |
| Six transaction types and exact ledger reads | Verified locally | Opening and adjustment post to equity. Income, expense, refund and fee use their own templates. Exact totals, liabilities, protected/spendable separation and precision beyond the maximum single posting were tested. |
| Transfer, fee and later payment | Verified locally | After transfer, BCA and ShopeePay were Rp5.800.000 and Rp200.000, with assets of Rp6.000.000 and zero expense. The fee raised expense to Rp1.000. The purchase left balances of Rp5.799.000 and Rp175.000, assets of Rp5.974.000 and expense of Rp26.000. |
| Atomic correction, retry and authorization | Verified locally | Tested fee disposition, original-date reversal, corrected history, duplicate and concurrent commands, conflict keys, bundled rollback, malformed postings at commit, owner isolation, RLS and stale-session denial. |
| Wallet lifecycle and reconciliation | Verified locally | Tested archive at zero balance with history preserved, signed discrepancies, stale comparisons and adjustment replay. Opening cutoffs covered equality and a confirmed zero balance. |
| Activity and onboarding | Verified locally | Playwright covered draft opening confirmation, wallet creation, transfer, correction, category filters and reconciliation. Reviewed mobile sheet and desktop Activity. |
| Owner onboarding sign-off | Complete | Verified two confirmed wallet openings with observation times and a saved payday in the local owner account. The owner confirmed that no funds require protection. Use the saved wallet openings and payday as configured. |

Final checks passed for lint, type checking, 9 unit tests, the production build, clean migration replay, the M0/M1 Supabase integration suite and 6 Playwright tests. No hosted database was modified.

Open gates and product questions are in [DECISIONS](DECISIONS.md#verification-and-approvals).

## M2 acceptance

| Criterion | Status | Evidence |
| --- | --- | --- |
| Ledger-backed Home, Budget and Wallets | Verified locally | Supabase tests compare cash and protection across views. Investment and liability postings affect net worth with no spendable cash contribution. Playwright created a budget and posted an expense from Home's quick action. |
| Allowance and reserves | Verified locally | Scenarios A–F passed. The initial, reserved and cash-constrained recommendations were Rp95.238, Rp85.714 and Rp50.000. Tested independent ceilings, refunds, oversized values, a fully reserved payment, correction, and reopening on reversal. |
| Policies, alerts and history | Verified locally | Tested calendar/payday boundaries, month-end clamping, Jakarta day cutoff, one-period rollover, category thresholds, zero income, and overspending. |
| Access and layout | Verified locally | Owner-only RPCs, denied direct grants, RLS and private responses. Playwright checked Home at 360, 390 and 1440px. Reviewed mobile Home and desktop Plan screenshots. |

Lint, type checking, production build, 23 unit tests, 19 Supabase integration tests, seven Playwright tests, and a clean migration replay passed. Test data was confined to a disposable local stack. No hosted database was changed.

## M3 acceptance

| Criterion | Status | Evidence |
| --- | --- | --- |
| Owner OAuth and credential fencing | Locally verified | One-time state bound to the owner and browser, PKCE, signature/nonce/scope validation, versioned AEAD and OAuth subject binding. Tested malformed state, revocation, missing access, stale callback/lease, disconnect and inaccessible private grants with isolated data. |
| Backfill, incremental sync and hard failures | Locally verified | High-water precedes paginated backfill. A crash before page progress replays one durable import. History expiry shows a gap until recovery and replay complete. Invalid page tokens, quota backoff and lease takeover were exercised. |
| Import, transfer and review | Locally verified with synthetic formats | Replay and exact provider references deduplicate. Distinct same-amount payments remain distinct. A Rp201.000 outgoing leg and Rp200.000 incoming leg create Rp200.000 principal and Rp1.000 expense. A Rp25.000 payment lowers the wallet and M2 budget by Rp25.000. Tested delayed legs in both orders, manual linking, concurrent confirmation, pre-opening review and reversal. |
| Activity, scheduler and deployment | Locally verified in isolation | Browser exercised expired state, review, Gmail provenance, blocked cross-origin requests and stubbed reauthorization at mobile and desktop widths. The Cron/Vault/pg_net statements and five-minute expression executed in a rolled-back local transaction. |
| Live myBCA review and confirmation | Verified locally against real Gmail data | The owner connected Gmail, reviewed a parsed HTML top-up and confirmed one balanced transfer. A read-only check after a successful follow-up sync found one active posting in the source group and no fee or expense. After correcting the destination, a read-only check confirmed one active transfer from the configured BCA wallet to ShopeePay, with the same Gmail source and no expense or fee. |
| Other provider coverage and unattended sync | Externally blocked | Both adapters remain ineligible for automatic posting. The myBCA effective time zone and ShopeePay payment sample remain open. V03 consent/policy/backup sign-off for deployment and V04 hosted smoke, including unattended refresh beyond seven days, remain pending. |

Lint, type checking, production build, 35 unit tests and 29 Supabase integration tests passed after the HTML adapter update. The prior browser run passed eight Playwright tests. All six migrations replayed on a disposable local database. The additive M3 migration was then applied to the owner’s local database. Test financial records were confined to the disposable stack. The owner enabled local Gmail testing. Hosted scheduling remains disabled.

Synthetic fixtures based on the supplied myBCA table structure verify extraction of the virtual-account top-up principal, total and reported wall time from plain text and a UTF-8 HTML part in multipart mail. The owner filter uses the observed sender and subject. The test fixtures contain synthetic financial data. The parser masks the reference and leaves the effective instant and fee unset. An owner can confirm a one-email transfer or link it to an existing posting. The corresponding ShopeePay incoming email is optional for manual review.

The hosted OAuth homepage and Gmail privacy page returned HTTP 200 while signed out. The owner verified that hosted Gmail sync retrieved two myBCA messages and placed both in review as unsupported formats.

Added review-only extraction for English myBCA outgoing bank transfers and QRIS payments. Synthetic fixtures cover the observed labels without account identifiers or live transaction references. An isolated integration test updated existing review rows after a retry, left balances unchanged before confirmation, and posted the confirmed QRIS expense once on replay. Lint, type checking, 51 unit tests, 36 Supabase integration tests and production build passed. The parser change awaits deployment and retry with the two hosted messages.

## M4 acceptance

M1 and M2 were complete at entry. The owner explicitly authorized M4 to proceed with the remaining M3 fixture and hosted checks. M4 consumes the same ledger for manual and imported postings. The unresolved ShopeePay email format and hosted Gmail scheduler do not affect its financial calculations.

| Criterion | Status | Evidence |
| --- | --- | --- |
| Goal history, lifecycle and estimates | Verified locally | Create/edit, pause/resume, complete only at target, archive, logical allocation/release, ledger contribution history and first milestone crossings. |
| Protected funds, ownership and exact amounts | Verified locally | Scenarios A, B and G through real local PostgreSQL. Existing protection stayed unchanged when allocated. Two competing requests yielded one allocation. Cash transfer, reversal after release, new funding, archived wallet history, owner checks and denied direct table grants passed. |
| Projection math | Verified locally | Scenarios C–F, explicit bonus months, zero and negative rates, leap years, required-contribution rounding and values beyond JavaScript safe integer. |
| Shared history and responsive UI | Verified locally | Liabilities reduce net worth. Home and Wealth agree on the same period cutoff. Playwright exercised goal progress, matching wallet figures, transfer visibility in Activity and projection settings. Checked 360, 390 and 1440px layouts. |

Lint, type checking, production build, 40 unit tests, 33 Supabase integration tests and nine Playwright tests passed. All migrations replayed on a disposable stack. The additive M4 migration is installed on the local owner database. No synthetic financial data was inserted there. No hosted resources were changed.

## M5 acceptance

M0, M1, M2 and M4 were complete at entry. M3's local myBCA and Gmail consent results remain valid. The remaining ShopeePay fixture, myBCA timezone, hosted consent and unattended Gmail checks are independent of M5's local implementation.

| Criterion | Status | Evidence |
| --- | --- | --- |
| Idempotent financial and sync events | Locally verified | An imported Rp25.000 expense creates one notification after replay. The Rp2.300.000 budget warns once at Rp1.840.000, and keys change in the next period. M4's Rp10.000.000 milestone, Gmail failure cooldown and expired grant notices were exercised. Notification delivery did not change ledger results. |
| Private push, preferences and delivery | Locally verified | RLS and ownership, device binding, privacy defaults, midnight quiet hours, competing claims, transient retry exhaustion and HTTP 410 deactivation passed. The transport used synthetic responses. Cron and cleanup SQL ran in a rolled-back local transaction. |
| PWA shell, history and owner authorization | Browser verified | Chromium covered generic offline and reconnect, private cache exclusion, preferences, denied and mock-granted permission, unread badges, present/missing transaction links and device unlink on logout. Responsive checks at 360, 390 and 1440 px passed. Worker activation and scoped cache cleanup were unit-tested. |
| Installed iPhone, real push, updates and combined MVP | Externally blocked | Canonical HTTPS deployment, configured VAPID and authorized scheduled worker are pending. V04 needs real platform measurements. V05 needs the physical iPhone and the integrated MVP smoke test. |

Lint, type checking, production build, 46 unit tests, 35 Supabase integration tests and 11 Chromium tests passed. All eight migrations replayed on a disposable local stack. The additive M5 migration was applied on the owner-local database after validation. Hosted resources were untouched.
