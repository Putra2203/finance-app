# API contracts

Paths below are under `/api`. Browser calls use the verified Supabase cookie session. Validate mutations with Zod and same-origin checks. Derive user identity server-side. Mark authenticated responses `Cache-Control: private, no-store`. JSON success is `{ data }`, with optional `nextCursor` on list responses. Errors use `{ error: { code, message, requestId, fieldErrors? } }`. Default statuses are 200 for reads/updates, 201 for creation, 204 for removal without a body, 401 for unauthenticated, 403 for disallowed origin, 404 for absent or foreign resources, 409 for conflicts, 422 for validation, 429 for rate limits with `Retry-After`, and 503 for temporary unavailability.

Use UUIDs, ISO instants with offsets, local dates as `YYYY-MM-DD`, and bounded cursor lists ordered by a stable date/ID pair. Validate canonical base-10 IDR strings with field-specific sign and range checks. Expose monetary rows through database JSON projections that emit IDR strings, including totals and exports. Financial commands require an `Idempotency-Key` header. Scope it by owner and operation and hash the normalized payload including the target resource ID. An identical replay returns the original result and a different payload under the same scoped key returns 409. Clients invalidate affected React Query keys after successful writes. The shapes below list principal fields and semantics. Task implementation freezes full Zod schemas and records intentional changes here.

## M0 — Account

| Contract | Input and outcome |
| --- | --- |
| `POST /auth/login`, `POST /auth/logout` | Owner email/password establishes a cookie session. Logout invalidates session and clears client data. |
| `GET /me`, `PATCH /me/settings` | Returns profile and onboarding state. Updates validated locale, timezone, payday, salary/bonus and editable defaults. |
| `POST /me/onboarding` | Saves staged setup and completion state. In M1, a separate payload with `openingWallets` creates up to three explicitly observed wallets in one idempotent command. Subsequent slices add Gmail and push setup status. |

## M1 — Ledger

| Contract | Input and outcome |
| --- | --- |
| `GET/POST /wallets`, `GET/PATCH /wallets/:id` | List wallets with exact totals or read one wallet. Create with `name`, `type`, optional `protected` and optional `opening: { amountIdr, observedAt }`. Edit name or protection, or send `{ archive: true }` at zero balance. |
| `GET/POST /categories`, `PATCH /categories/:id` | Owner list, create with `name` and `kind` (INCOME or EXPENSE), edit name or archive. |
| `GET/POST /transactions`, `GET/PATCH /transactions/:id`, `POST /transactions/:id/reversal` | Cursor list supports `walletId`, `type`, `categoryId`, `from`, `to`, `search`, `sort` (`new` or `old`) and `cursor`. Use `{ transaction: { type, walletId, amountIdr, effectiveAt, toWalletId?, categoryId?, description?, note? }, fee?: { amountIdr, categoryId?, note? } }` for creation or correction. Transfers require two distinct owned asset wallets. A correction of an active linked fee requires `feeDisposition` (`retain`, `reverse`, or `replace`). Reversal accepts `retain` or `reverse` for the fee. Results include original, reversal, new posting and fee IDs when applicable. |
| `POST /wallets/:id/reconciliations`, `GET /wallets/:id/reconciliations` | Compare with `{ observedIdr, observedAt }` and return expected balance and discrepancy. Send `{ observationId }` to post a separate adjustment. A changed expected balance returns 409. One observation may apply at most one adjustment. |

Date filters are inclusive local dates in the account timezone. Amounts in transaction drafts are positive except for signed adjustments. The server use cases read PostgreSQL snapshots through `ledger_read`. The manual `transaction.create` command routes through the private `ledger_post` template, with provenance persisted in the same transaction. M3 can add a scoped source claim/link command on that template without allowing clients to specify import provenance.

## M2 — Dashboard and budgets

| Contract | Input and outcome |
| --- | --- |
| `GET /dashboard?on=` | Local as-of date, calendar-month income, expense and savings metrics, exact balances, payday countdown, budget detail, monthly cash-flow and net-worth trends, recent activity, and alerts. |
| `GET/POST /budgets`, `PATCH /budgets/:id`, `GET /budgets/current?on=` | Submit `cycle` (`calendar` or `payday`), `limitIdr`, `rollover`, `categories` (category IDs and caps), `monthlyThreshold`, `categoryThreshold`, `dailyThreshold`, and `minimumCashIdr`. Effective dates use the account timezone. Read model includes headroom, reserves, pace, daily/weekly history and previous periods. |
| `POST /budgets/:id/reservations`, `PATCH /budgets/:id/reservations/:reservationId` | Create with `name`, `amountIdr`, `dueOn` and `budgetIncluded`. Update with `{ paymentId }` or `{ cancel: true }`. Payments match a single active expense group. |

Read dates may range from 370 days ago through today. The server builds one database snapshot per dashboard read. Budget writes use the existing owner lock and idempotency store.

## M3 — Gmail

| Contract | Input and outcome |
| --- | --- |
| `POST /gmail/connect`, `GET /gmail/callback`, `DELETE /gmail/connection` | Initiation returns an authorization URL. Callback validates state, current owner, connection generation and verified Google account identity before saving credentials. A different account requires a deliberate disconnect and new connection. Disconnect fences jobs before a bounded revoke attempt and local credential removal. Report when manual Google revocation is needed. |
| `PATCH /gmail/connection` | Update the import start date, interval, transfer matching window and provider filters and wallet mappings. Filter/date changes restart coverage with durable deduplication. |
| `GET /gmail/status`, `GET /gmail/runs`, `POST /gmail/sync` | Health, backfill/gap state, last success and sanitized runs. `trigger: manual or app_open` returns bounded status/counts or an active/throttled outcome with retry guidance. |
| `GET /gmail/review`, `POST /gmail/review/:id/resolve` | Keyset-paginated queue (`before` and `beforeId`). Resolve with `retry`, `ignore`, `reject`, `link` to an active owned posting or `confirm` using the M1 transaction bundle. A `peerId` joins two providers' sources for confirmed transfers. Resolution and posting commit together. Replaying the same confirmation returns the existing transaction ID. |
| `POST /internal/gmail/sync` | Cron bearer and small bounded request. Return safe run counts and availability only. Server selects due connection. |

## M4 — Goals and wealth

| Contract | Input and outcome |
| --- | --- |
| `GET/POST /goals`, `GET/PATCH /goals/:id` | Validated goal draft or lifecycle action `pause`, `resume`, `complete`, `archive`. Read returns exact progress, thresholds and first crossings. Detail paginates recent contribution history with `before` and `beforeId`. |
| `POST /goals/:id/contributions` | `allocate` or `release` changes an exclusive cash claim. `contribute` posts one current-time transfer from the selected wallet to the dedicated protected wallet. Submit the wallet UUID and exact IDR amount with an idempotency key. |
| `GET /wealth/history?from=&to=` | Up to twelve observed month-end periods with assets, liabilities, net worth and goals. Current month ends at request time. |
| `PATCH /wealth/projection` | Saves exact scenario inputs, optional regular contribution override, bonus frequency and explicit month numbers. No ledger write. |

## M5 — PWA and push

| Contract | Input and outcome |
| --- | --- |
| `GET /notifications` | Filter by `category` or `unread=true`. Page with `before` and `beforeId`, or use `count=true` for unread count. Returns at most 20 visible notices. |
| `PATCH /notifications`, `PATCH /notifications/:id` | `{action:"read_all"}` for all notices. Individual actions are `read`, `unread` and `archive`. |
| `GET/PATCH /notifications/preferences` | Master and category toggles, timezone, quiet hours as local minutes since midnight, opt-in details and sync failure cooldown. Toggles govern push. |
| `GET /notifications/preview?id=…`, `POST /notifications/sync` | Authenticated device preview uses the enrolled cookie and returns text and unread count. Sync refreshes owner-only budget notice state through a throttled snapshot. |
| `GET/POST /push/subscriptions`, `DELETE /push/subscriptions/:id` | List device status with optional public VAPID key. Register or reconcile endpoint and encryption keys. Bind the browser with an HttpOnly device cookie. Remove an owned enrollment. |
| `POST /internal/notifications/dispatch` | Dedicated bearer triggers a bounded event scan and delivery. Returns counts without delivery credentials. |

## M6 — Planning

| Contract | Input and outcome |
| --- | --- |
| `GET/POST /payday/allocations`, `PATCH /payday/allocations/:id`, `POST /payday/allocations/:id/record` | Template/proposal, source income ID, shares and reservations. Confirm, edit or dismiss. Separately record completed movements with ledger references. |
| `GET/POST /recurring-expenses`, `PATCH /recurring-expenses/:id`, `POST /recurring-expenses/:id/payments` | Due rules, schedule, amount and optional liability. Link or record payment with principal/interest split when applicable. |
| `GET/POST /liabilities`, `PATCH /liabilities/:id` | Liability wallet link, terms, outstanding principal and commitments. Balance is a read model. |
| `POST /purchases/evaluate`, `GET/POST /purchases`, `PATCH /purchases/:id` | Evaluate or save dated item, category and price. Return four-state result, reason codes, budget/saving/goal deltas and future value scenario. |

## M7 — Portfolio and simulator

| Contract | Input and outcome |
| --- | --- |
| `GET/POST /investments/assets`, `PATCH /investments/assets/:id` | Asset type, identifiable label and position-wallet summary. |
| `POST /investments/assets/:id/transactions`, `POST /investments/assets/:id/valuations` | Ledger-backed buy/sell, distribution, reinvestment or fee with exact units and cash fields. Valuation takes date, position version and total market value. |
| `GET /investments/portfolio?on=`, `POST /projections/compound` | Position values, cost, returns, allocation and contributions. Projection validates scenarios and returns dated rows, contributions, growth and target date with rounding assumptions. |

## M8 — Assistant

| Contract | Input and outcome |
| --- | --- |
| `GET/POST /assistant/conversations`, `GET /assistant/conversations/:id`, `POST /assistant/conversations/:id/messages` | Owner-only history. Return deterministic facts and local response, with optional scenario explanation and mode flag. |
| `GET /assistant/insights`, `POST /assistant/insights` | Request weekly/monthly or topic review, deterministic context and optional eligible explanation. Cache keyed by context version and mode. |

## M9 — Release and data rights

| Contract | Input and outcome |
| --- | --- |
| `GET /me/export` | Recently authenticated owner downloads versioned user-domain JSON with postings, settings and other user-facing records. Exclude credentials. |
| `POST /me/delete` | Recent reauthentication and explicit confirmation. Securely disables access, disconnects integrations, purges data and deletes the Auth user. Failures after lockout leave a retryable deletion operation. |
| `GET /health` | Minimal liveness status and no user data. |
