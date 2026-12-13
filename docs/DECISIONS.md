# Decisions

| ID | Planning decision | Reason |
| --- | --- | --- |
| D01 | One Next.js modular monolith on Vercel Hobby, with Supabase Free as the database, auth and scheduler | One deployable app and personal-use operating costs |
| D02 | Exact IDR through SQL and JSON, with append-only balanced postings and atomic, idempotent commands. Corrections restate the affected effective dates and retain their audit date. | Traceable balances and safe retries |
| D03 | MVP order and boundaries follow [ROADMAP](ROADMAP.md) | Manual finance precedes integrations and advanced workflows |
| D04 | One dedicated wallet per funded goal. Aggregate targets calculate from distinct wallets. Portfolio market values use an overlay on position carrying values. | Avoid double counting |
| D05 | Separate owner login from Gmail OAuth. Prefer Google Personal mode for the project's creator mailbox and key imports by verified Google subject. Require documented policy fit before live access and explicit owner approval for the manual-only fallback. | Limit access and preserve core availability |
| D06 | Gemini feature flag defaults off. Local explanations and projections are always available. Outbound context is limited to reviewed non-personal scenario data. | Unpaid Gemini terms and Gmail Limited Use |
| D07 | Use a static offline shell and generic push payloads by default | Limit exposure on shared devices and lock screens |
| D08 | Use editable IDR/Indonesian/Jakarta defaults plus explicit payday and opening-balance confirmation | Safe onboarding without inferring balances or a payroll date |
| D09 | Verify Free-tier backup and restore before storing live financial data and repeat the rehearsal at M9 | Protect data from the first owner deployment |

## Verification and approvals

| ID | Gate | Evidence or owner decision |
| --- | --- | --- |
| V01 | Before M0 | The owner approved implementation of M0 and the prototype recorded in [DESIGN](DESIGN.md). |
| V02 | M1 onboarding sign-off complete | The local owner confirmed two wallet openings with observation times and saved payday. The owner confirmed that no funds require protection. The confirmed wallet openings supplant the proposed opening amounts. |
| V03 | M3 live Gmail authorization and sign-off | Before requesting live Gmail access, authorize the owner-only deployment, confirm account eligibility and document Google policy fit for extraction, hosted processing, derived-data retention and any assessment obligations. Before live sign-off, prove redirect acceptance, unattended refresh beyond seven days and scheduled sync. Confirm opening dates/import coverage and representative, sanitized provider samples out of band. If any gate fails, leave Gmail disabled pending explicit owner approval of the manual-only fallback. |
| V04 | Before M3/M5 scheduler sign-off | Verify Free/Hobby eligibility, extension grants, canonical host reachability, failure/resume behavior and scheduled load for the enabled jobs. Record measured usage in PROGRESS. |
| V05 | Before M5 MVP sign-off | Test the target iPhone and OS with a Home Screen install, permission, delivery and a notification deep link over the production origin. If Gmail is enabled, test consent from the installed app. If it loses the owner session, offer connection from the signed-in Safari site and keep callback checks intact. |
| V06 | Before M6/M7 acceptance | Approve affordability thresholds, due-date/month-end handling, portfolio basis convention and contribution timing assumptions. Proposal is end-of-month contributions and weighted-average cost basis. |
| V07 | Before M8 Gemini activation | Approve local-only processing of personal financial insights and the proposed scenario-only external boundary. Verify unpaid terms, location/model availability and quotas. Keep personal data and Gmail-derived data local. |
| V08 | Before first live financial data and again at M9 | Authorize the deployment, confirm backup location, frequency and retention, and record a successful synthetic restore rehearsal before any live financial data. At M9 recheck free-tier policies, usage and rollout authorization and rehearse recovery against the full schema. |

Platform evidence and release fallbacks are in [DEPLOYMENT](DEPLOYMENT.md#platform-feasibility).

## M4 goal funding

The owner requested in-place allocations as well as real contributions. Funded goals can reserve existing cash across eligible wallets and optionally receive transfers into one dedicated protected wallet. The ledger owns actual balances. A claim reserves funds against a wallet, and a transfer contribution follows its active ledger posting group. General wallet protection and claim protection share the same cash calculation.
