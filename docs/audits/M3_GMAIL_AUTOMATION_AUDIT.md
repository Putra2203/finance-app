# Compound — M3 Feature Audit: Gmail Integration, Transaction Automation & Smart Auto-Posting

**Audit Date:** 2026-12-15  
**Repository Branch:** `main` (HEAD `adc4a52`, clean working tree)  
**Audit Scope:** Read-only code, SQL migration, test, and configuration audit (zero source/schema/production modifications).  
**Final Verdict:** **`SMART AUTO-POSTING PARTIALLY IMPLEMENTED`**

---

## 1. Executive Summary

Compound **already has a complete, ledger-safe automatic posting engine implemented in PostgreSQL** (`private.gmail_ingest` → `private.gmail_post` → `private.execute_ledger_command`) alongside a production-grade Gmail OAuth + History API + `pg_cron`/`pg_net` background synchronization pipeline and Web Push notification triggers.

**However, in the current live codebase, automatic posting NEVER executes.** Every single email imported from Gmail is unconditionally routed to the manual Review Queue (`status = 'review'`). Nothing enters the financial ledger, updates wallet balances, or updates budgets without manual owner confirmation.

---

## 2. Direct Answer to the Owner’s Question

> **When a new supported bank or e-wallet transaction email arrives, can Compound automatically record the transaction into the financial ledger, update wallet balances, and update budget calculations without requiring owner confirmation?**

**No.** Today, **100% of Gmail-imported transactions require manual confirmation** in Activity → Sync → Review Queue:
1. **BCA (`bcaAdapter`)** hardcodes `verified: false`, `authentic: () => false`, `confidence: "review"`, and omits timezone-aware `effectiveAt` ([src/modules/gmail/parsers/bca.ts:47-64](../../src/modules/gmail/parsers/bca.ts#L47-L64)). In [src/modules/gmail/parsers/providers.ts:133-148](../../src/modules/gmail/parsers/providers.ts#L133-L148), this forces `verified = false` and `reason = "unverified_format"`, blocking `private.gmail_ingest` ([supabase/migrations/20261211050000_gmail.sql:403](../../supabase/migrations/20261211050000_gmail.sql#L403)) from ever reaching `private.gmail_post`.
2. **ShopeePay (`SHOPEEPAY`)** is an unimplemented stub (`unverified("shopeepay-unverified")`, `parse: () => null`) ([src/modules/gmail/parsers/providers.ts:56-63](../../src/modules/gmail/parsers/providers.ts#L56-L63)), returning `reason = "unsupported_format"` for every email.

---

## 3. Current End-to-End Transaction Lifecycle

```mermaid
flowchart TD
    A["Bank / E-Wallet Email Arrives in Gmail"] --> B["Trigger: pg_cron (*/5m) -> POST /api/internal/gmail/sync<br/>OR App Open (GmailAppOpen, 5m throttle)<br/>OR Manual Sync Now (POST /api/gmail/sync)"]
    B --> C["public.gmail_worker('claim') — DB lease (35s), due_at & failure backoff"]
    C --> D["authorize(): AEAD open() refresh token -> Google OAuth refresh()"]
    D --> E["Discover IDs: History API (phase=history) OR Search Query (backfill/recovery)"]
    E --> F["Fetch metadata (From, Subject) -> identify(message, config)"]
    F --> G{"Provider adapter"}
    G -- "BCA (bcaAdapter)" --> H["Fetch full MIME -> parse HTML/text table<br/>Hardcoded: verified=false, authentic=false, confidence=review, no effectiveAt"]
    G -- "SHOPEEPAY (stub)" --> I["unverified(): parse() returns null -> reason=unsupported_format"]
    H --> J["normalizedSource() -> verified=false, reason=unverified_format"]
    I --> K["gmail_worker('ingest') -> private.gmail_ingest()"]
    J --> K
    K --> L{"why IS NULL AND verified=true AND draft IS NOT NULL?"}
    L -- "UNREACHABLE TODAY (liveAdapters)" --> M["private.gmail_post() -> execute_ledger_command('transaction.create') -> status='posted'"]
    L -- "ALWAYS TAKEN TODAY" --> N["Insert/Update transaction_sources status='review'"]
    N --> O["Trigger private.notify_gmail_source() -> TRANSACTION_REVIEW_REQUIRED"]
    N --> P["Owner manually confirms in ReviewSheet -> gmail_owner('resolve','confirm') -> private.gmail_post()"]
    P --> Q["Balances, Net Worth, Budgets & Activity Updated"]
```

| Stage | Source File & Function | Automatic? | Owner Required? | Notes |
| --- | --- | --- | --- | --- |
| 1. Discovery trigger | `src/app/api/internal/gmail/sync/route.ts` (`POST`), `src/modules/gmail/sync/app-open.tsx` (`GmailAppOpen`), `src/app/api/gmail/sync/route.ts` | Yes (cron + app-open) | No (if cron enabled) | Bounded `maxDuration = 30`, `AbortSignal.timeout(21_000)` |
| 2. Claim & lock | `supabase/migrations/20261211050000_gmail.sql:470-562` (`gmail_worker('claim')`) | Yes | No | `FOR UPDATE` row lock, `35s` lease, `due_at` & exponential failure backoff |
| 3. OAuth refresh | `src/modules/gmail/sync/runner.ts:40-53`, `oauth/google.ts:117-118`, `oauth/crypto.ts` | Yes | Only if expired/revoked | Read-only scope `gmail.readonly` + `openid`; AES-256-GCM versioned AEAD |
| 4. Email fetch | `src/modules/gmail/sync/transport.ts:13-39`, `runner.ts:89-185` | Yes | No | History API (`messageAdded`), backfill query, 24h recovery, `perRun = 10` |
| 5. Provider ID | `src/modules/gmail/parsers/providers.ts:69-81` (`identify`) | Yes | Pre-configured once | Exact 1 `From` + 1 `Subject` fragment match; excludes `SPAM`/`TRASH` |
| 6. Parse & normalize | `parsers/bca.ts`, `parsers/bca-html.ts`, `parsers/providers.ts:109-152` | Yes | No | **Hardcodes `verified=false`, `authentic=false`, `confidence=review`** |
| 7. Dedup & transfer match | `20261211050000_gmail.sql:309-429` (`private.gmail_ingest`) | Yes | No | `message_id` unique, `strong_key` unique, `fingerprint`, manual-match check, 2-sided `transferRef` match |
| 8. Ledger posting | `20261211050000_gmail.sql:403-449` (`private.gmail_post`) | **Code exists, unreachable** | **Yes (via `gmail_owner('resolve')`)** | Calls `private.execute_ledger_command('transaction.create')` |
| 9. Notifications | `20261211070000_notifications.sql:100-168` | Yes | No | Emits `TRANSACTION_REVIEW_REQUIRED`, `TRANSACTION_IMPORTED`, `SYNC_FAILED`, `GMAIL_REAUTHORIZATION_REQUIRED` |

---

## 4. Actual Automatic Posting Behavior (Critical Audit)

| Question | Answer | Exact Source Reference |
| --- | --- | --- |
| 1. Does an auto-posting function exist? | **Yes** (`private.gmail_post` called inside `private.gmail_ingest`) | `supabase/migrations/20261211050000_gmail.sql:96-111, 403-448` |
| 2. Is it called by the Gmail sync pipeline? | **Yes** (`runSync` → `gmail_worker('ingest')` → `private.gmail_ingest`) | `src/modules/gmail/sync/runner.ts:124`, `20261211050000_gmail.sql:582-588` |
| 3. Can it create real financial ledger entries? | **Yes** (calls `private.execute_ledger_command(actor, 'transaction.create', bundle)`) | `20261211050000_gmail.sql:100-108` |
| 4. Does it execute without owner interaction? | **No — unreachable with `liveAdapters`** | `src/modules/gmail/parsers/providers.ts:60-63, 133-148` |
| 5. Enabled by default? | **No** (no adapter sets `verified: true`) | `src/modules/gmail/parsers/bca.ts:49`, `providers.ts:57` |
| 6. Controlled by a user preference? | **No** (`SyncConfig` has no auto-post toggle) | `src/modules/gmail/contracts.ts:15-20` |
| 7. Controlled by an env var? | Only Gmail enablement (`GMAIL_ENABLED`) & cron (`GMAIL_SCHEDULE_ENABLED`), not auto-posting | `src/modules/gmail/env.ts:13, 29` |
| 8. Controlled by provider/template verification? | **Yes** — gated strictly by `adapter.verified && adapter.authentic(msg) && confidence === "high" && Boolean(effectiveAt)` | `src/modules/gmail/parsers/providers.ts:133, 145` |
| 9. Intentionally disabled? | **Yes (safety gate pending real-email verification & DKIM/timezone proof)** | `src/modules/gmail/parsers/bca.ts:20, 49, 52, 63`; `docs/DEPLOYMENT.md:53` |

**Exact conditions required for auto-posting in `providers.ts:133-148` + `gmail.sql:403-448`:**
1. `adapter.verified === true` *(currently `false` for both BCA and ShopeePay)*
2. `adapter.authentic(message) === true` *(currently `() => false` for both)*
3. `event.confidence === "high"` *(currently hardcoded `"review"` in `bca.ts:63`)*
4. `event.effectiveAt` present with timezone offset *(currently omitted in `bca.ts:59-64`; only `reportedLocalTime` is returned)*
5. `providerConfig.walletId` mapped to an active, non-archived wallet with `opened_at IS NOT NULL`
6. `classification` is one of `merchant_payment`/`wallet_payment` (`OUT` → `EXPENSE`), `fee` (`OUT` → `FEE`), `refund` (`IN` → `REFUND`), or a 2-sided matched `top_up`/`internal_transfer` (`transferRef` + opposite direction + same `amountIdr` + 2 different enabled providers within `matchMinutes`)
7. No `feeIdr` on non-transfer events (`!transfer && feeIdr` → `uncertain_fee`)
8. No `potential_duplicate` against existing manual/Gmail transactions or fingerprints, and not before `opening_cutoff`.

---

## 5. Background Synchronization Status

- **Code exists:** Yes — `supabase/operations/gmail-cron.sql` schedules `compound-gmail` every 5 minutes (`*/5 * * * *`) using `pg_cron` + `pg_net` (`net.http_post`) with Supabase Vault secrets (`compound_app_origin`, `compound_gmail_sync_secret`) calling `POST /api/internal/gmail/sync` (`src/app/api/internal/gmail/sync/route.ts`).
- **PWA-closed / iPhone-locked execution:** Supported architecturally — `POST /api/internal/gmail/sync` authenticates via Bearer `GMAIL_SYNC_SECRET` (no browser session required), uses `SUPABASE_SERVICE_ROLE_KEY`, and refreshes the encrypted Gmail refresh token server-side.
- **App-open & manual triggers:** Also implemented (`GmailAppOpen` throttled to 5 min; manual sync throttled to 15s).
- **Hosted configuration status:** **UNVERIFIED from repo alone** (requires checking Vercel env `GMAIL_ENABLED=true`, `GMAIL_SCHEDULE_ENABLED=true`, and Supabase `cron.job` + Vault secrets). `docs/HANDOFF.md:19` records a prior 3-hour cadence Gmail smoke run in MVP QA.
- **OAuth token expiration risk:** If Google OAuth app is in **External Testing** mode, refresh tokens expire every 7 days (`docs/DEPLOYMENT.md:46`), causing `state = 'expired'` and emitting `GMAIL_REAUTHORIZATION_REQUIRED` until the owner reconnects.

---

## 6. Provider Capability Matrix

| Provider | Adapter | Supported Templates | Verified Status | Wallet Mapping | Auto-Post Eligible Today? |
| --- | --- | --- | --- | --- | --- |
| **BCA** | `bcaAdapter` (`bca-my-bca-journal-v3`) | 1) `Transfer to BCA Virtual Account` (ShopeePay VA only)<br/>2) `Transfer to BCA Account` (outgoing IDR)<br/>3) `QRIS Payment` (outgoing IDR) | **Partially supported, unverified** (`verified: false`, `authentic: () => false`, no timezone offset) | Optional `walletId` in `SyncConfig` | **No** (always `unverified_format` → `review`) |
| **ShopeePay** | `unverified("shopeepay-unverified")` | **None** (`parse: () => null`) | **Not implemented** (no real-email fixture) | Optional `walletId` in `SyncConfig` | **No** (always `unsupported_format` → `review`) |

**Transaction-Type Breakdown:**
- **BCA:** QRIS payment (parsed for review), Outgoing BCA account transfer (parsed for review), ShopeePay VA top-up (parsed for review, fee difference stored only as `reportedTotalIdr`, not `feeIdr`). **Unsupported:** Debit card purchase, incoming bank transfer, salary/income, non-ShopeePay VA/e-wallet top-ups, standalone admin fee, refund, reversal.
- **ShopeePay:** **All types unsupported** (merchant payment, incoming top-up, outgoing/incoming transfer, refund, admin fee — awaiting real email fixtures).

---

## 7. Transaction Parser, Trust & Validation Assessment

- **HTML & Text parsing:** Strong security posture — `parse5` (`scriptingEnabled: false`) strips `<script>`, `<style>`, `hidden`, `aria-hidden="true"`, `display:none`, `visibility:hidden`, ignores attachments/`message/rfc822`, enforces 48 KB body cap and 70 MIME part cap, rejects ambiguous/duplicate fields, rejects non-`"Successful"` status, enforces whole-IDR `BigInt` bounds (`providers.ts:83-103`, `bca-html.ts:1-82`).
- **Missing authenticity check:** `transport.ts:33` only fetches `From` and `Subject` in metadata mode (not `Authentication-Results` / `DKIM-Signature` in metadata; full mode fetches all payload headers, which `authentic(message)` can inspect once implemented).
- **Timezone ambiguity:** `bca.ts:20` intentionally does not assume `+07:00` because myBCA timestamps (`14 Dec 2026 09:42:00`) omit timezone; however, Gmail `internalDate` (epoch ms) is available and can cross-check `Asia/Jakarta` (`+07:00`) within a tight window (e.g., ±5 minutes) to safely establish `effectiveAt`!
- **Category handling:** Unknown category does **NOT** block auto-posting (`gmail.sql:432-439` sets `categoryId` only if `categoryName` matches an active user category; otherwise posts uncategorized!).

---

## 8. Review Queue, Wallet Mapping, Deduplication & Internal Transfers

- **Review Queue (`gmail_owner('resolve')`):** Currently acts as a **mandatory confirmation pipeline (Option A)** because 0% of items qualify for auto-posting. Review items (`status IN ('review', 'retry')`) are stored only in `public.transaction_sources` and **never affect wallet balances, budgets, or net worth**. Approval is atomic and idempotent (`command_keys` keyed by `source_id` + `sha256(bundle)`). No batch approval exists.
- **Wallet Mapping:** Persistent per-provider `walletId` mapping IS implemented in `SyncConfig` (`gmail_owner('config')` validates ownership via `private.ledger_wallet`). Missing/archived/unopened wallet cleanly routes to `reason = 'wallet_mapping'`. Limitation: only **1 wallet per provider** (multiple BCA accounts cannot be mapped by account suffix yet).
- **Deduplication:** Strong 4-layer defense in `gmail.sql`:
  1. `gmail_source_identity` unique index `(user_id, mailbox_subject, message_id)`
  2. `gmail_strong_identity` unique index `(user_id, mailbox_subject, provider, strong_key)` (note: `bca.ts:63` truncates reference to last 6 chars `"…"` and never sets `authoritativeReference: true`, so `strongKey` is currently always `undefined`!)
  3. `fingerprint` check against prior non-ignored sources
  4. Manual transaction overlap check (`effective_at ± matchMinutes`, same wallet, same amount, same type) → routes to `potential_duplicate` review instead of double-posting.
- **Internal Transfer & Top-Up (`BCA Rp201.000 → ShopeePay Rp200.000 + Fee Rp1.000`):**
  - `private.gmail_ingest` (`gmail.sql:335-398`) **already implements** 2-sided atomic transfer + fee posting (`type: 'TRANSFER'` + `fee: { amountIdr }`), order-independent matching (if peer already posted, links as duplicate instead of double-posting).
  - **Blocked today** because: (a) ShopeePay has no adapter to supply the `IN` side, (b) `bca.ts` does not compute `feeIdr = total - amount` or emit `transferRef`, and (c) unmatched transfers route to `unmatched_transfer` review (safe — never misclassified as expense/income).

---

## 9. Financial Ledger, Categorization, Settings, Notifications & Observability

- **Financial Ledger:** Auto-posting (`private.gmail_post`) uses the **exact same** `private.execute_ledger_command(actor, 'transaction.create', bundle)` as manual transactions — preserving integer IDR precision, balanced double-entry ledger, budget/goal recalculations, and reversal support.
- **Categorization:** Exact name match (`lower(k.name) = lower(proposed->>'categoryName')`) only (`gmail.sql:432-439`). No merchant-to-category rules or learning from prior manual approvals exist yet. Does not require Gemini/LLM.
- **Settings (`SyncConfig` / `SyncPane`):** Existing UI & backend support `importStart`, `intervalMinutes` (5–1440), `matchMinutes` (1–1440), and per-provider `enabled`, `walletId`, `sender`, `subject`. **Missing:** Auto-post mode toggle (`manual_review` vs `smart_auto_post`), per-provider auto-post toggle, pause/kill switch.
- **Notifications (`20261211070000_notifications.sql:100-168`):** Already wired via DB triggers for `TRANSACTION_REVIEW_REQUIRED` (on `status = 'review'`), `TRANSACTION_IMPORTED` (on `status = 'posted'` with `origin = 'GMAIL'`), `SYNC_FAILED` (on failures ≥ 2), and `GMAIL_REAUTHORIZATION_REQUIRED` (on `state = 'expired'`). Delivered via Web Push when PWA is closed.
- **Observability:** Good run-level visibility (`Health` + last 20 `Run` rows showing `processed`, `imported`, `duplicates`, `review`, `parseFailures`, `phase`, `lastSuccessAt`, `nextDueAt`, `failures`) and transaction origin badge (`Manual` vs `Gmail · BCA`).

---

## 10. Scenario Verification Matrix (S01–S20)

| ID | Scenario | Actual Behavior | Auto / Manual | Ledger Impact | Evidence & Status |
| --- | --- | --- | --- | --- | --- |
| S01 | Verified BCA QRIS expense | Parsed as `merchant_payment` (`OUT`), routed to `review` (`unverified_format`) | Manual | None until confirmed | `tests/unit/gmail.test.ts` (17/17 PASS), `bca.ts:80-84` — **PARTIAL** |
| S02 | Verified BCA incoming income | `parse()` returns `null` → `unsupported_format` | Manual | None | `bca.ts:53-86` — **NOT IMPLEMENTED** |
| S03 | Verified ShopeePay merchant expense | Stub returns `null` → `unsupported_format` | Manual | None | `providers.ts:62` — **NOT IMPLEMENTED** |
| S04 | BCA→ShopeePay transfer + Rp1.000 fee | BCA side parsed as `top_up` (`reportedTotalIdr`, no `feeIdr`/`transferRef`); ShopeePay stub fails → `review` | Manual | None until confirmed | `bca.ts:66-73`, `gmail.sql:335-398` — **PARTIAL** |
| S05 | Transfer missing destination | Routed to `unmatched_transfer` / `review` | Manual | None (safe) | `gmail.sql:399-400` — **PASS** |
| S06 | Unknown merchant, valid data | Validated (`counterparty` optional); still blocked by `verified=false` | Manual today | None today | `providers.ts:37, 140` — **PARTIAL** |
| S07 | Unknown spending category | Does NOT block auto-posting (posts uncategorized if verified) | Auto-capable | Ready once verified | `gmail.sql:432-439` — **PASS** |
| S08 | Unsupported email template | Routed to `review` (`unsupported_format`) | Manual | None | `providers.ts:120` — **PASS** |
| S09 | Duplicate Gmail message ID | Skipped (`duplicates`) via unique index | Automatic | None | `gmail.sql:75, 309-310` — **PASS** |
| S10 | Already recorded manually | Detected via wallet+amount+time window → `potential_duplicate` review | Manual review | None (no double-post) | `gmail.sql:412-424` — **PASS** |
| S11 | Repeated synchronization | History cursor + `message_id` dedup prevents re-importing | Automatic | None | `runner.ts:135-185` — **PASS** |
| S12 | Concurrent synchronization | `FOR UPDATE` + `35s` lease returns `outcome: 'active'` | Automatic | Safe | `gmail.sql:546, 555-566` — **PASS** |
| S13 | Expired access token | Automatically refreshed via AEAD-decrypted refresh token | Automatic | Continues normally | `runner.ts:40-53` — **PASS** |
| S14 | Expired/revoked refresh token | Marks `state='expired'`, emits `GMAIL_REAUTHORIZATION_REQUIRED` | Automatic alert | Safe fallback to manual | `runner.ts:189`, `notifications.sql:154-155` — **PASS** |
| S15 | Missing wallet mapping | Routed to `review` (`wallet_mapping`) | Manual | None | `providers.ts:146`, `gmail.sql:407-411` — **PASS** |
| S16 | Sync while app is closed | `pg_cron` + `pg_net` → `/api/internal/gmail/sync` implemented | Automatic (if hosted cron on) | Review only today | `gmail-cron.sql`, `internal/gmail/sync/route.ts` — **NOT VERIFIED** (hosted runtime) |
| S17 | Auto-posting without confirmation | **Blocked** by `verified: false`, `authentic: () => false`, `confidence: "review"`, no `effectiveAt` | Manual only | None | `bca.ts:49-64`, `providers.ts:133` — **FAIL** (not active) |
| S18 | Manual approval of review item | Posts atomically via `private.gmail_post`, updates balances/budgets | Manual | Exact ledger posting | `gmail.sql:271-275`, `tests/e2e/m3.spec.ts` — **PASS** |
| S19 | Failed/pending bank email | Rejected (`Status !== "Successful"` → `null` → `unsupported_format`) | Safe | None | `bca.ts:55`, `tests/unit/gmail.test.ts` — **PASS** |
| S20 | Refund or reversal email | `providers.ts:137` supports `REFUND`, but neither BCA nor ShopeePay parses refunds | Not implemented | None | `providers.ts:137`, `bca.ts:66-85` — **NOT IMPLEMENTED** |

---

## 11. Financial Invariant Verification

- **Manual & confirmed Gmail path:** Preserves the exact invariant (BCA `Rp6.000.000` → `Rp5.799.000`, ShopeePay `Rp0` → `Rp175.000`, Net Worth `Rp5.974.000`, Ordinary Income `Rp0`, Expenses `Rp26.000`, Protected `Rp4.000.000`, Spendable `Rp1.974.000`) because `private.gmail_post` delegates directly to `private.execute_ledger_command(actor, 'transaction.create', bundle)`.
- **Unattended Gmail path:** Cannot yet complete this scenario end-to-end without manual confirmation due to Blockers #1–#4 above.

---

## 12. Feature Completeness Matrix

| Feature | Status | Evidence / Remaining Requirement |
| --- | --- | --- |
| Gmail OAuth (`gmail.readonly`, PKCE, AEAD) | **IMPLEMENTED AND VERIFIED** | `oauth/google.ts`, `oauth/crypto.ts`, `tests/unit/gmail.test.ts` |
| Email discovery & History API incremental sync | **IMPLEMENTED AND VERIFIED** | `sync/runner.ts`, `sync/transport.ts` |
| Scheduled background sync (`pg_cron` + `pg_net`) | **IMPLEMENTED BUT UNVERIFIED** | `supabase/operations/gmail-cron.sql`, `/api/internal/gmail/sync`; verify hosted cron & `GMAIL_SCHEDULE_ENABLED` |
| BCA parsing (QRIS, Transfer, ShopeePay VA) | **PARTIALLY IMPLEMENTED** | `parsers/bca.ts` (unverified, no DKIM check, no timezone `effectiveAt`, no incoming/debit/refund) |
| ShopeePay parsing | **NOT IMPLEMENTED** | `providers.ts:62` stub; needs real sanitized email fixtures |
| Transaction validation & ledger integration | **IMPLEMENTED AND VERIFIED** | `providers.ts:109-152`, `private.gmail_post` |
| Persistent wallet mapping (1 per provider) | **IMPLEMENTED AND VERIFIED** | `SyncConfig.providers[p].walletId` |
| Deduplication & manual overlap check | **IMPLEMENTED AND VERIFIED** | `gmail.sql:75-77, 309-333, 412-429` (needs `authoritativeReference` for `strong_key`) |
| 2-sided internal transfer & fee matching | **IMPLEMENTED BUT DISABLED** | `gmail.sql:335-398` ready; blocked by missing `transferRef`/`feeIdr` in `bca.ts` & missing ShopeePay parser |
| Automatic categorization (merchant rules) | **PARTIALLY IMPLEMENTED** | Exact `categoryName` match only; no merchant rules/learning |
| Automatic posting engine (`private.gmail_post`) | **IMPLEMENTED BUT DISABLED** | Unreachable until adapters pass `verified`, `authentic()`, `high` confidence & `effectiveAt` |
| Manual review queue | **IMPLEMENTED AND VERIFIED** | `gmail_owner('resolve')`, `ReviewSheet` |
| Transaction & sync notifications | **IMPLEMENTED AND VERIFIED** | `notifications.sql:100-168` (`TRANSACTION_IMPORTED`, `TRANSACTION_REVIEW_REQUIRED`, `SYNC_FAILED`, `GMAIL_REAUTHORIZATION_REQUIRED`) |
| Automation mode settings (`manual` vs `smart_auto_post`) | **NOT IMPLEMENTED** | Needs `autoPost` boolean/mode in `SyncConfig` & `SyncPane` |

---

## 13. Target Smart Auto-Posting Architecture (Recommendation)

Reuse the **existing** `transaction_sources.status` (`posted`, `review`, `duplicate`, `linked`, `ignored`, `rejected`, `retry`) and `private.gmail_ingest` — **zero rewrite of the financial ledger required**:

1. **Deterministic Decision Pipeline:**
   - **`AUTO_POST` (`status = 'posted'`):** Only when **all** hold: (a) owner enabled Smart Auto-Posting for that provider, (b) `Authentication-Results` verifies `dkim=pass` & `spf=pass` aligned with the provider's domain (`bca.co.id` / ShopeePay domain), (c) template is explicitly marked `verified` (e.g., BCA QRIS `OUT` → `EXPENSE`; verified ShopeePay merchant `OUT` → `EXPENSE`), (d) `effectiveAt` resolved cleanly via `Asia/Jakarta` cross-checked against Gmail `internalDate` within ±10 min, (e) mapped active wallet exists, (f) no duplicate/manual overlap. Category defaults to `Uncategorized` if no merchant rule matches (never blocks posting).
   - **`NEEDS_REVIEW` (`status = 'review'`):** Ambiguous outgoing/incoming bank transfers (`Transfer to BCA Account`), missing wallet mapping, `potential_duplicate`, `uncertain_fee`, `opening_cutoff`, or failed DKIM/SPF alignment.
   - **`WAITING_FOR_RECONCILIATION` (`status = 'review'`, `reason = 'unmatched_transfer'`):** Single-sided top-up/internal transfer waiting for its peer email within `matchMinutes` (existing behavior in `gmail.sql:335-400`!).
   - **`DUPLICATE_SKIPPED` (`status = 'duplicate'` / `'linked'`):** Existing `message_id`, `strong_key`, or paired transfer peer.
2. **Minimal Settings Model:** Add `autoPost: boolean` (default `false` — opt-in!) per provider inside `SyncConfig.providers[provider]` plus a global pause toggle in `SyncPane`, preserving Direction B UI.

---

## 14. Prioritized Remediation Roadmap

| Task ID | Category | Description | Affected Files | Risk | Complexity |
| --- | --- | --- | --- | --- | --- |
| **M3A-01** | Config / Ops Verification | Verify hosted Vercel `GMAIL_ENABLED`, `GMAIL_SCHEDULE_ENABLED`, Supabase `pg_cron` (`compound-gmail`), and Google OAuth production/personal mode (>7d refresh token) | Hosted Vercel & Supabase dashboards | Low | Low |
| **M3A-02** | Backend Safety | Implement `authentic(message)` verifying `Authentication-Results` (`dkim=pass`, aligned domain) in `providers.ts` / `bca.ts` | `src/modules/gmail/parsers/providers.ts`, `bca.ts` | High (security) | Medium |
| **M3A-03** | Parser Upgrade (BCA) | Resolve `effectiveAt` (`+07:00` cross-checked against `internalDate`), hash full `Reference No.` for `authoritativeReference: true` (`strong_key`), compute `feeIdr = total - amount` on ShopeePay VA top-ups, and promote verified **BCA QRIS** template to `confidence: "high"` | `src/modules/gmail/parsers/bca.ts`, `tests/unit/gmail.test.ts` | Medium | Medium |
| **M3A-04** | Settings & Opt-in Control | Add per-provider `autoPost: boolean` (default `false`) to `SyncConfig`, `gmail_owner('config')`, `private.gmail_ingest`, and `SyncPane` UI | `contracts.ts`, new migration, `sync-pane.tsx` | Low | Low |
| **M3A-05** | Provider Expansion (ShopeePay) | Collect sanitized real ShopeePay emails (merchant payment + incoming top-up) and implement verified `shopeePayAdapter` to unlock ShopeePay QRIS/merchant auto-post AND 2-sided BCA↔ShopeePay transfer auto-matching | `src/modules/gmail/parsers/shopeepay.ts`, `providers.ts` | Medium | Medium |
| **M3A-06** | UX / Categorization | Add deterministic merchant-to-category lookup from owner's previously confirmed transactions (no LLM required) | `private.gmail_ingest` / new SQL helper | Low | Low |

**Shortest safe path to genuine unattended auto-posting:** Complete **M3A-01 → M3A-02 → M3A-03 → M3A-04** first — this immediately unlocks safe, opt-in automatic posting for **BCA QRIS expenses** with zero schema overhaul, while keeping bank transfers and ShopeePay safely in Review until **M3A-05** real fixtures are supplied.
