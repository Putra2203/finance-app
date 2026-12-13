# Compound implementation plan review

## Implementation readiness

**READY WITH CONDITIONS**

The corrected plan is ready for M0 once the owner approves implementation (V01). No P0 implementation blocker was found. The existing modular monolith, balanced ledger, free-tier hosting and approved prototype remain the plan.

## Findings and applied corrections

| Severity | Finding | Applied correction |
| --- | --- | --- |
| P1 | The original plan specified exact integers but did not require lossless serialization at the database boundary. It also left header-only transactions and retry collisions under-specified. | Emit IDR strings before JSON decoding, preserve full-width sums, enforce posting shape at commit and retain the command result atomically with the canonical request hash. Add M0/M1 boundary and concurrency checks. [Database](DATABASE.md#ledger-invariants), [API](API_CONTRACTS.md), [M1](tasks/M1.md) |
| P1 | Reversal dating, bundled fee corrections and reconciliation races could change period totals or duplicate adjustments. | Separate effective and audit times. Restate historical totals on correction, date actual refunds independently, explicitly resolve linked fees and revalidate reconciliation under lock. Treat activity through a confirmed wallet opening instant as included in its opening snapshot. [Database](DATABASE.md#ledger-invariants), [M1](tasks/M1.md) |
| P1 | A unique transfer pair alone allows one source to participate in multiple pairs. A late leg, manual entry or import replay could create another posting. | Claim sources and strong event keys atomically, allow one canonical posting group, and send ambiguous one-sided or weak matches to review. Link a verified late leg and retain source adjudication through reversals. [Architecture](ARCHITECTURE.md#integrations), [Database](DATABASE.md#keys-and-access), [M3](tasks/M3.md) |
| P1 | Read models could disagree on cash buckets and historical cutoffs. The allowance could charge a fully reserved payment a second time. | Define shared balances and cutoffs, preserve funded-wallet protection and calculate daily pace for each ceiling using its unreserved spend. Restore obligations on payment reversal and apply the portfolio valuation once per position. Add cross-view and reserved-payment tests. [Architecture](ARCHITECTURE.md#financial-rules), [M2](tasks/M2.md), [M4](tasks/M4.md) |
| P1 | OAuth reconnects and Gmail pagination needed explicit identity, checkpoint and race behavior. Live consent also depends on policy fit and any applicable assessment. | Use a verified Google subject, fence callbacks and writes, and make refresh/disconnect outcomes explicit. Promote the incremental cursor only after a complete pass and recover stale history with a bounded rescan and visible gap. Separate pre-access review from live evidence and make fallback acceptance explicit. [Security](SECURITY.md#gmail-and-gemini), [Architecture](ARCHITECTURE.md#integrations), [Google verification exceptions](https://support.google.com/cloud/answer/13464323?hl=en), [Google Workspace policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy) |
| P1 | Next.js authorization alone cannot protect exposed Supabase reads or privileged RPCs, especially with an unexpired JWT after profile lockout. | Make owner and active-profile checks explicit at the Data API, isolate job RPCs and secrets, and test direct access and stale JWTs. Keep authenticated App Router payloads out of worker caches. [Security](SECURITY.md), [M0](tasks/M0.md), [Supabase Data API security](https://supabase.com/docs/guides/api/securing-your-api) |
| P1 | M3/M5 may store real financial data before the original M9 recovery rehearsal. | Move the first backup and restore gate to before live data and repeat it against the complete release in M9. [Deployment](DEPLOYMENT.md#backup-restore-and-outages), [Decisions](DECISIONS.md#verification-and-approvals) |

## Deferred improvements

| Severity | Milestone | Work |
| --- | --- | --- |
| P2 | M3, M5 | Measure actual scheduler, route and quota usage and rehearse pause/resume. Five-minute polling is feasible through Supabase Cron at 8,640 scheduled Gmail calls per 30 days before retries or manual calls. Vercel Hobby native Cron is daily. Keep durable progress in application rows. [M3](tasks/M3.md), [M5](tasks/M5.md), [Supabase Cron](https://supabase.com/docs/guides/cron), [Vercel Cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) |
| P2 | M5 | Confirm Home Screen installation, permission from a tap, Apple endpoint delivery, deep links and worker updates on the owner's iPhone running iOS 16.4+. Reconcile subscriptions and suppress historical push on rollout. Keep in-app history available. [M5](tasks/M5.md), [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) |
| P2 | M7 | Exercise partial position reclassification, residual investment cash, a later trade and stale valuation fallback in a single cross-view fixture. [M7](tasks/M7.md) |
| P3 | M9 or later | Consider balance aggregates only if measured queries justify the extra consistency work. [Database](DATABASE.md#keys-and-access) |

The approved shell, page layouts and interaction patterns accommodate the corrected contracts through the production adjustments already in the design spec. The six prototype files were preserved. The existing leased runner and ledger read models cover the planned scale. [Design](DESIGN.md#production-adjustments)

## Unresolved blockers and gates

- **Before M0** Owner approval is the remaining start gate.
- **Before M1 acceptance** The owner must confirm opening balances, protection, observation dates and payday convention (V02).
- **Before live Gmail and M3 acceptance** Account eligibility, documented policy fit, any assessment requirement, representative provider evidence, production refresh beyond seven days and scheduled operation remain unverified. If live access is unavailable, M4 requires explicit owner acceptance of the manual-only fallback (V03–V04). [Google scope classification](https://developers.google.com/workspace/gmail/api/auth/scopes), [Google token expiration](https://developers.google.com/identity/protocols/oauth2)
- **Before first live data and MVP release** V08 requires authorized deployment and a successful restore rehearsal. V04–V05 require scheduler and installed-device evidence for the accepted scope. Later release gates remain in [DECISIONS](DECISIONS.md#verification-and-approvals).

Verification passed for 102 local links and anchors, all six prototype file hashes and synthetic allowance examples for reserved payments, one-ceiling spending, overspend and the last day of a cycle. Runtime checks begin with the M0 scaffold.
