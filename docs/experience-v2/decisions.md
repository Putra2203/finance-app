# Experience 2.0 Architecture & Conflict Decisions

This log records every prototype-versus-production conflict and key architectural decision so functional, financial, and security invariants are never compromised.

## DEC-E01: Offline Privacy Concealment & No Offline Mutation Queue
- **Conflict**: The Direction B prototype (`b.js`, `B-SPEC.md`) displays cached private balances behind an offline pill and allows submitting transactions into a local `"Queued, not posted"` state.
- **Production Rule**: [SECURITY.md](../SECURITY.md#push-and-data-lifecycle) and `src/modules/pwa/runtime.tsx` require that already-open views **conceal private content when the browser reports offline**, revalidate on history restoration, and require an online request for mutations. The Service Worker (`public/sw.js`) caches only `/offline.html`, `/offline.css`, and `/icons/compound-192.png`.
- **Decision**: **Preserve production security.** Keep full-screen privacy concealment on offline (`PwaRuntime`), restyled in Direction B warm graphite + English. Do **not** implement an offline financial mutation queue, do **not** persist private financial mutations to browser storage, and do **not** modify `public/sw.js` cache privacy rules.

## DEC-E02: Real Ledger Wallets Instead of 7 Fixed Prototype Cards
- **Conflict**: The prototype hardcodes 7 wallets (3 BCA Paspor cards, ShopeePay, Cash, Emergency Fund, Mutual Funds) and computes totals by summing client-side arrays.
- **Production Rule**: [ARCHITECTURE.md](../ARCHITECTURE.md#financial-rules) requires all wallet balances, net worth, spendable cash, and protected savings to originate from PostgreSQL ledger RPCs. Emergency fund allocations may live inside unprotected cash wallets rather than as a separate wallet.
- **Decision**: Render only real wallets from `readLedger(client, "wallets")` / `/api/wallets`. Map wallet visual variants deterministically from existing `type`, `protected`, and `name` metadata (with a warm-leather default and a distinct liability variant). Never synthesize fake wallets or sum client-side transaction arrays. If user-selectable card themes are desired later, require explicit owner approval before any DB/API change.

## DEC-E03: No Invented Financial Health Score on Home
- **Conflict**: The prototype's Home screen displays a `78 / 100 Strong` Financial Health ring alongside the `Rp100M` target.
- **Production Rule**: The existing M2 dashboard (`src/modules/budget/summary.ts`) provides budget utilization, alerts, savings rate, and payday countdown—not a 0–100 health score.
- **Decision**: Do **not** invent a fabricated 0–100 financial health score. Replace that duo slot on Home with real ledger-backed **Cycle Health / Budget Status** (e.g., actual budget utilization % or saving rate + payday countdown) paired with the real **Primary Wealth Target** bead track (when a primary goal exists, or a clear CTA to configure one).

## DEC-E04: Wealth Projection Uses M4 Deterministic Model (No M7 Return Slider, No Fake Deposit Simulation)
- **Conflict**: The prototype's Wealth screen includes an `Annual return (estimate) 0–15%` slider and a `"Simulate +Rp23.135.000"` button that mutates in-memory Mutual Funds balance to trigger a milestone celebration.
- **Production Rule**: [ARCHITECTURE.md](../ARCHITECTURE.md#m4-projections) defines M4 projections as zero-return deterministic cash-flow modeling (`salaryIdr`, `livingIdr`, `extraExpensesIdr`, `extraIncomeIdr`, `bonusIdr`, `bonusFrequency`, `bonusMonths`, `mode: expected | conservative | custom`). Investment returns belong to M7 (out of scope). Celebrations must only fire on confirmed financial events.
- **Decision**: Wire Wealth projection controls exclusively to the existing `PATCH /api/wealth/projection` M4 contract (regular contribution / mode / bonus schedule). Omit the M7 annual return slider and omit the fake-deposit simulation button from production UI. Trigger the Direction B milestone celebration only on real, confirmed first milestone crossings from the ledger/goals domain.

## DEC-E05: Assistant Destination Remains Explicitly Unavailable (M8 Out of Scope)
- **Conflict**: The prototype's Assistant screen provides a scripted mock chat with 3 canned questions.
- **Production Rule**: M8 Assistant is out of scope for Experience 2.0 and must not imply implementation.
- **Decision**: Keep `/assistant` accessible in the 7-destination Wallet Clasp Dock and desktop rail, styled in Direction B as a clean unavailable state explaining that Assistant is not yet enabled—no fake chat UI.

## DEC-E06: Strict CSP Compatibility (`src/proxy.ts`)
- **Conflict**: The prototype loads `Instrument Serif` from `fonts.googleapis.com` and uses inline `style="..."` attributes throughout HTML templates.
- **Production Rule**: `src/proxy.ts` enforces `font-src 'self'` and `style-src 'self' 'nonce-...'` in production.
- **Decision**: Load `Instrument Serif` via `next/font/google` (self-hosted at build time under `'self'`). Avoid un-nonced runtime `<style>` tags and verify all `motion/react` animations and dynamic CSS custom properties (`--mx`, `--my`, `--p`, `--hue`, `--x`) under production `next build && next start` with real CSP headers in E1.

## DEC-E07: Uncertain Network Failure Copy on Financial Mutations
- **Conflict**: The prototype shows `"We couldn’t save this. Nothing was changed."` on any form error.
- **Production Rule**: Only claim `"Nothing was changed."` when the server has returned an error response (e.g., 4xx/5xx) confirming no mutation occurred. If a network drop/timeout leaves the outcome uncertain, instruct the user to check status or retry safely with the same idempotency key without claiming nothing changed.
- **Decision**: Differentiate HTTP error responses (`"We couldn't save this. Nothing was changed."` or server message) from transport/network errors (`"Connection lost before confirmation. Check your activity or retry with the same details."`) in `useLedgerAction`.

## DEC-E08: Theme & Dark-Only Direction B Identity
- **Conflict**: Existing settings include a Light/Dark/System theme toggle (`data-theme`). Direction B is designed around a cohesive warm-graphite & parchment physical wallet desk (`#171513`).
- **Decision**: Apply Direction B as the canonical Experience 2.0 visual identity (`color-scheme: dark`, `#171513` background). Preserve the existing `/api/me/settings` theme field in the backend contract without breaking API compatibility, and document whether light mode is retired or deferred in Settings.

## DEC-E09: Motion Dependency Addition (Deferred to E1)
- **Decision**: E0 adds **no** dependencies. E1 will add `motion` (`motion/react`, free MIT package) as the single approved animation runtime. No GSAP, Three.js, or Rive.
