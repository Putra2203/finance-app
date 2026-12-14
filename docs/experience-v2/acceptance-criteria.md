# Experience 2.0 Acceptance Criteria

Every milestone E1–E8 must satisfy its task-specific gates plus these cross-cutting release criteria before E8 can be marked `EXPERIENCE V2 READY FOR RELEASE`.

## 1. Financial Integrity (Non-Negotiable)
- All balances, net worth, spendable cash, protected savings, allowances, and goal progress originate exclusively from PostgreSQL ledger RPCs / domain services (`bigint` exact IDR).
- Canonical invariant scenario passes across Home, Wallet, Activity, Plan, and Wealth:
  - Initial: BCA `Rp6.000.000`, ShopeePay `Rp0`, Protected savings `Rp4.000.000`.
  - Actions: Internal transfer `Rp200.000`, admin fee `Rp1.000`, expense `Rp25.000`.
  - Verified totals: BCA `Rp5.799.000`, ShopeePay `Rp175.000`, Net worth `Rp5.974.000`, Income `Rp0`, Expenses `Rp26.000`, Protected savings `Rp4.000.000`, Spendable `Rp1.974.000`.
- Review transactions remain excluded from balances and budgets until confirmed.
- No optimistic balance mutations; idempotency keys and duplicate-submit guards remain intact.

## 2. Visual Fidelity & Craftsmanship (Direction B)
- Exact Direction B palette (`#171513`, `#2b2622`, `#efe9df`, `#f2ede5`, `#a79e93`, `#9cc9e8`, `#b6a4ff`, `#f0b25a`, `#86d6a3`, `#ece5d6`); green used only for positive financial semantics.
- Instrument Serif (display/hero) + Geist (UI) + Monospace (receipts) + `tabular-nums` on all financial figures.
- Physical ISO `1.586` wallet cards in `cqw` units inside recessed felt pocket; no real card numbers/CVV/PIN/bank logos; non-affiliation disclaimer present.
- Receipt-strip paper timeline emerging from `.slit` with accessible contrast.
- Verified visually against `design-exploration/b-wallet/` across `320px`, `390×844`, `430px`, `768px`, `800px`, and `1440px`.

## 3. Motion, Loading & Async States
- Approved spring tokens (`snap 520/38`, `smooth 220/27`, `lively 260/18`, `gentle 90/20`) and durations (`120/200/320/560ms`).
- `AnimatedMoney` never counts up from `0` on initial/unknown state and never leaks hidden balances in privacy mode.
- All 22 async component keys have component-matched skeletons using shared geometry (**0px unexpected layout shift**), never mount real private data while pending, never replay on cached visits, and never replace valid content during background refresh.
- `prefers-reduced-motion: reduce` disables travel, shimmer, parallax, and particles while keeping all functionality intact.

## 4. English-Only Interface & Formatting
- 100% natural English UI copy across pages, labels, errors, toasts, notifications, offline screen, and `aria-label`s. Original bank, merchant, and user-entered text preserved.
- Currency: `Rp6.500.000` (no space after `Rp`), compact `Rp2.8M` with accessible full value.
- Dates: `14 Dec 2026`, 24-hour `Asia/Jakarta` (WIB). Percentages: `76.9%`.

## 5. Accessibility, Security & Automated Checks
- All touch targets `>= 44×44px`; visible `#b6a4ff` focus rings; keyboard + button alternatives for every gesture; focus trap & restoration on sheets/arc menu; `[hidden]` never overridden.
- Strict CSP (`src/proxy.ts`), Auth/RLS, offline privacy concealment (`PwaRuntime`), SW cache privacy (`public/sw.js`), and push subscription privacy remain unbroken.
- Automated suite passes: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:integration`, `npm run test:e2e`, and `npm run build`.
- Physical iPhone 12 PWA checklist completed and confirmed by the owner.
