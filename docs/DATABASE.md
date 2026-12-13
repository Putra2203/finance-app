# Database

Apply forward-only, ordered SQL migrations by milestone. Generate Supabase types after schema changes. Every user-owned row has `user_id uuid`, timestamps as needed, and an owner-scoped FK to each parent through unique `(user_id, id)` keys. Use `timestamptz` for instants, `date` for local dates and `bigint` for whole IDR. Financial rows support a controlled account purge. Ordinary lifecycle uses archive, reversal, or supersession.

## Entity map

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : owns
  PROFILES ||--|| FINANCIAL_SETTINGS : configures
  PROFILES ||--o{ LEDGER_ACCOUNTS : owns
  LEDGER_ACCOUNTS ||--o| WALLETS : backs
  PROFILES ||--o{ TRANSACTIONS : owns
  TRANSACTIONS ||--|{ LEDGER_ENTRIES : contains
  LEDGER_ACCOUNTS ||--o{ LEDGER_ENTRIES : receives
  CATEGORIES o|--o{ TRANSACTIONS : classifies
  GMAIL_CONNECTIONS ||--o{ SYNC_RUNS : executes
  GMAIL_CONNECTIONS ||--o{ TRANSACTION_SOURCES : discovers
  TRANSACTIONS o|--o{ TRANSACTION_SOURCES : records
  TRANSACTION_SOURCES ||--o{ SYNC_ERRORS : flags
  TRANSACTION_SOURCES ||--o{ TRANSACTION_MATCHES : participates
  BUDGETS ||--o{ BUDGET_CATEGORIES : caps
  BUDGETS ||--o{ BUDGET_RESERVATIONS : reserves
  FINANCIAL_GOALS ||--o{ GOAL_WALLETS : references
  WALLETS ||--o{ GOAL_WALLETS : funds
  FINANCIAL_GOALS ||--o{ GOAL_CONTRIBUTIONS : tracks
  TRANSACTIONS ||--o{ GOAL_CONTRIBUTIONS : proves
  WALLETS ||--o| LIABILITIES : describes
  WALLETS ||--o| INVESTMENT_ASSETS : backs
  INVESTMENT_ASSETS ||--o{ INVESTMENT_TRANSACTIONS : records
  INVESTMENT_ASSETS ||--o{ INVESTMENT_VALUATIONS : values
  NOTIFICATIONS ||--o{ NOTIFICATION_DELIVERIES : schedules
  PUSH_SUBSCRIPTIONS ||--o{ NOTIFICATION_DELIVERIES : receives
  AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
```

The table groups list the supporting rows omitted from the main relationship diagram. Each root is owner-scoped.

| Slice | Tables and key details |
| --- | --- |
| M0 | `profiles` keyed by Auth user ID, active/deleting state. `financial_settings` 1:1 with profile, locale/timezone/currency, salary/bonus, payday, onboarding state and editable proposed defaults. `audit_logs` for redacted security and domain actions. |
| M1 | `ledger_accounts` kind and role, including hidden system counterparts. `wallets` unique account link, type, name, protection, opening observation and archive marker. `categories` can be archived. `transactions` type, effective instant, recorded instant, category, note, origin and correction/fee links. `ledger_entries` immutable signed postings. `transaction_sources` records manual provenance per posting. `wallet_reconciliations` stores the observation, comparison and adjustment link. `command_keys` holds retained mutation keys, request hashes and results. |
| M2 | `budgets` owner-scoped, effective-dated policy with cycle, cap, rollover and alert thresholds. `budget_categories` stores each policy revision's category caps. `budget_reservations` stores the due date, budget inclusion and an optional payment transaction and posting group. Owner-scoped RPCs manage these tables. Budget history is derived from dated policies and ledger postings. |
| M3 | `gmail_connections` single live connection per owner, mailbox identity, auth state and generation, durable history/backfill checkpoints, due times and lease. Encrypted token fields are private. `transaction_sources` optional transaction link, stable Gmail identity, provider reference, adapter version, status and minimal parsed fields. `transaction_matches` normalized pair of distinct sources, kind and linking decision. `sync_runs` trigger, timestamps, outcome/counters. Per-source failure reasons and retry state live in `transaction_sources`. Per-run health reasons and counters live in `private.sync_runs`. |
| M4 | `financial_goals` configuration and lifecycle, `goal_wallets` eligible or designated savings wallets, `goal_contributions` append-only claims and canonical transfer group links, `goal_milestone_events` first crossings, `goal_projection_settings` assumptions. Optional dedicated wallets have one active owner goal. |
| M5 | `private.notifications` owns event identity, typed subject, optional detail and read/archive state. `notification_preferences` stores delivery policy. `push_subscriptions` binds one private endpoint and key pair to a browser/device. `notification_deliveries` fences one delivery per event/device using a lease and generation. `notification_scans` throttles budget evaluation. |
| M6 | `salary_allocations` versioned template or proposal, optional income transaction, integer shares and execution references. `recurring_expenses` recurrence, due/payment history through `budget_reservations` and optional liability link. `liabilities` unique liability wallet, creditor and terms. `planned_purchases` purchase inputs and status. |
| M7 | `investment_assets` type and unique position wallet. `investment_transactions` immutable ledger-linked execution, exact units, basis and proceeds. `investment_valuations` dated total market value plus position version. |
| M8 | `ai_conversations`, `ai_messages` and `financial_insights` hold owner-approved history and sanitized cached outcomes. Unique insight cache key and durable daily buckets for capped AI requests and token reservations. |

## Ledger invariants

Use debit-positive, credit-negative signed amounts. Positive assets and negated liability balances represent what is owned and owed. Income normally credits income accounts. Expense normally debits expense accounts. Opening balances and adjustments use explicit equity counterparts. Each posted transaction has at least two nonzero entries whose signed sum is zero. Enforce balance and shape at commit via the posting RPC and a deferred constraint trigger, including changes touching either side of a transaction link. Category/classification and wallet-role rules constrain the posting template. Store separate fee transactions in the same atomic command where required.

Only audited RPCs can post. Deny direct writes to ledger rows and computed balances. Bound postable magnitudes to `1..9223372036854775807` IDR so either posting sign and its inverse fit. Leave sums of `bigint` postings as exact `numeric` until serialized as strings. Enforce the posting shape at commit for transaction rows as well as entries, including a transaction inserted with no entries.

M1 reads and writes through `ledger_read` and `ledger_command`. No direct financial table grants are needed. Wallet balances include postings through the requested instant, including archived-wallet history. Refunds credit expense on their own effective date. Net cash flow measures ordinary movements backed by asset wallets. Liability-only expenses affect expenses and debt, while equity openings, adjustments and internal transfers affect neither ordinary flow nor expenses.

Use the effective instant for financial reads and a separate recorded instant for audit. Reversal cancels the original entries and classification at their original effective instant, and can happen once per original. Replacement posts at the corrected effective instant in the same command. Historical balances and cycle metrics are restated from those effective dates. An actual refund or return of funds is a new event on its own effective date. Link a bundled fee to its parent and require an explicit retain, reverse or replace decision when correcting or reversing the parent.

Atomic commands lock affected owner, wallet and source rows in stable order. Reserve the owner/operation/key and commit the canonical payload hash and original result with the write, including fees and source links. Archive requires zero balance and no live posting links. Preserve financial account kind once used. A confirmed opening snapshot includes activity through its observation instant. Hold later-discovered activity at or before that cutoff for review on every affected wallet, including zero openings. Reconciliation records the original comparison and recomputes the expected balance under the wallet lock before applying any adjustment. A changed expected balance requires renewed confirmation, and one observation can create at most one adjustment.

## Keys and access

- Index transactions by `(user_id, effective_at desc, id desc)`, entries by account plus transaction, and index FKs and owner/due or owner/status queries where used. Use cursor pagination and parameterized summaries. Introduce aggregates only after measuring.
- Unique constraints cover command key per owner/operation, reversal link, Gmail mailbox/message identity across reconnects, normalized match pairs and notification event keys. Use provider reference as a strong key only within a validated provider/account/direction/event scope. Treat weaker matches as candidates.
- A resolved import source belongs to one canonical posting group, with at most one matched counterpart for a transfer. Enforce this independently of pair uniqueness. Claim or link sources and any strong provider event key atomically with posting. Keep source links resolvable through the reversal/replacement chain. A reversed import stays adjudicated on replay.
- Use RLS on exposed tables and owner checks on RPCs. Keep credentials, delivery endpoints, leases and job internals in a private schema or grant access solely through narrow interfaces. Privileged RPCs explicitly check ownership or declared job authority, use a fixed search path and revoke default grants. See [SECURITY](SECURITY.md).

## M3 provenance and job state

Migration `20261211050000_gmail.sql` adds private connection, OAuth state, run and match records. Use the owner RPC for sanitized reads and review. Use the service-only worker RPC for credential operations, leased ingestion, checkpointing and job completion. The active-owner row lock serializes resolution and M1 posting. The generation and lease fence callbacks and stale jobs.

Gmail message identity is unique by owner, Google subject and message ID across reconnects. A verified scoped provider reference adds a strong deduplication key. Fingerprints and similar ledger records identify review candidates. Source records link to the canonical posting group, preserving attribution through corrections and reversals. Confirmed transfer principal and optional fee post atomically through the M1 command and contribute to the existing M2 summaries.

M4 writes serialize on the active owner row and use request-hash-bound idempotency keys. Explicitly linked wallets constrain allocation eligibility. A savings aggregate includes all savings and protected wallets, designated cash wallets, and allocated cash in other wallets. Net worth includes asset and liability balances. Liquid assets include bank, cash, savings and e-wallet balances. Historical net worth uses effective ledger cutoffs. Goal progress also considers when allocations were recorded. Goal settings themselves are current configuration and do not have a historical version log.

## M5 notification events

Gmail source and health transitions and M4 milestone and completion transitions write deduplicated in-app rows during the originating database transaction. One import is keyed by ledger group, a goal milestone by goal and configured amount, and Gmail reauthorization by grant generation. Sync failures use the configured cooldown. Budget notices reuse M2's exact snapshot on app-open and scheduler ticks. Daily and low-cash notices use the owner date. Period warnings and overruns are separate events keyed by policy and cycle start. Category warnings add the category ID. A new cycle or date makes the corresponding notice eligible again. Repeated crossings in the same period share the same notice. Short-lived budget states between scans can go unobserved.

The notice table is the outbox. Dispatch stages recent unread notices for eligible devices and claims deliveries with `SKIP LOCKED`. Before sending it rechecks ownership, subscription generation, event state, category/master settings and local quiet hours. Quiet hours defer an attempt until their end, including across midnight. Retries use exponential delay starting at 60 seconds, honor bounded `Retry-After` values and stop after five attempts or the 12-hour eligibility window. The provider TTL is 15 minutes. External acceptance can be ambiguous after a timeout, so the worker uses a stable notification tag to reduce duplicate presentation. Delivery runs after commit and does not change the ledger.
