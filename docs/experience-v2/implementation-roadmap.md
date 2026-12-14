# Implementation Roadmap (E0–E8)

Experience 2.0 is delivered through nine sequential, gated milestones. Each milestone stops for owner approval before the next begins.

## Milestone Sequence

| ID | Milestone | Core Scope | Dependencies |
| --- | --- | --- | --- |
| **E0** | Experience Audit & Architecture | Frontend inventory, Direction B audit, conflict resolution, architecture docs, E0–E8 task briefs, baseline checks. No UI edits, no new deps. | Approved Master Directive |
| **E1** | Design System & Motion Foundation | Add `motion`, self-host `Instrument Serif`, Direction B CSS tokens & materials, centralized motion tokens/primitives, `SkeletonBoundary` + `SkeletonSlot`, English `BigInt` IDR/date formatters, `BottomSheet` primitive. CSP production verification. | Owner approval of E0 |
| **E2** | Application Shell & Wallet Clasp Dock | Replace `AppShell` with `WalletShell` (warm graphite desk, mobile `WalletClaspDock` + sinusoidal 7-destination arc menu, desktop `112px` rail + `412px` persistent `WalletDeskPane` at `>= 800px`), `PrivacyProvider`, `ToastProvider`, real App Router routes, safe areas & `dvh`. | E1 |
| **E3** | Physical Wallet & Receipt Activity | 7 physical `WalletCard` variants + default/liability, felt pocket `WalletStack` (drag, buttons, dots, keyboard, shared-layout expansion), `/activity` & `/activity/wallets/[id]` receipt-strip timeline, `AddEntrySheet`, `TransactionDetailSheet`, Gmail sync card & paper `ReviewTicket` queue. | E2 |
| **E4** | Home & Financial Visualization | Direction B `/home` editorial layout: Net Worth + Spendable/Protected split, mobile `WalletStack` slot, Daily Allowance tray, 4 Quick Actions, Cycle Status & Primary Target beads, Insights, Recent 4 on receipt paper, real-data SVG visualizations. | E3 |
| **E5** | Plan & Wealth Experience | Direction B `/plan` (Allowance, Segmented Budget Meter, Coin-Stack Envelopes with ≥85% warnings, Daily Spending SVG bars, Protected Savings, Policy/Reservation sheets) and `/wealth` + `/wealth/goals/[id]` (Actual vs. Estimate SVG journey, 5-node Milestone Map, M4 deterministic projection settings, Emergency Fund, Goals, Contributions, confirmed milestone celebration). | E4 |
| **E6** | Supporting Experiences | Direction B `/notifications` + preferences + device enrollment, `/settings` + `/profile` (privacy toggle, Gmail, devices, Safari PWA install guide, financial prefs, non-affiliation disclaimer), `/assistant` unavailable state, `/login`, `/onboarding`, `/tentang`, `/gmail/privacy`, offline privacy screen, update prompt, error boundaries. | E5 |
| **E7** | Loading & English Consistency Audit | Audit all 22 skeleton keys across every async state (initial, component, cached, refresh, pagination, empty, error, retry, offline, mutation, reduced motion); verify 0px skeleton-to-loaded layout shift; grep & remove all remaining Indonesian UI strings while preserving merchant/bank/user text. | E6 |
| **E8** | Visual, Motion, Mobile & Financial QA | Full regression suite: exact financial invariant scenario, interaction/gesture regression, loading & security regression, lint/typecheck/unit/integration/E2E/build, multi-viewport visual comparison, physical iPhone 12 owner checklist, and `RELEASE_REPORT.md`. | E7 |

## Migration Strategy & Safety

- **Incremental replacement without parallel permanent shells**: Migrate bottom-up (tokens/primitives → shell → wallets/activity → home → plan/wealth → supporting screens → audit → QA). Keep legacy CSS rules only until their consuming components are replaced, then delete obsolete rules in the same or immediately following milestone.
- **Branch & Production Safety**: Work on a dedicated feature branch (never push/merge/deploy to production without explicit owner sign-off). Never modify hosted Supabase schemas, production env vars, Gmail OAuth config, VAPID keys, or Cron schedules.
- **Zero backend regressions**: Keep all `src/modules/*/server*`, `src/modules/*/domain/commands.ts`, `src/modules/*/domain/views.ts`, API routes, and SQL migrations untouched unless an explicit, owner-approved change is logged in [decisions.md](decisions.md).
