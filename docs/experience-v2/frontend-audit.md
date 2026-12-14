# Frontend Audit (E0 Baseline)

Audit conducted against commit `465e98d` (with local M5/MVP QA docs). Total existing client UI code is ~2,838 lines across 23 `.tsx` files plus `src/app/globals.css` (294 lines).

## 1. Runtime, Dependencies, and Security Posture

- **Framework**: Next.js `16.5.1` (App Router, Turbopack), React `19.3.1`, TypeScript `6.0.3` (strict), Tailwind CSS `4.3.5` (`@tailwindcss/postcss`).
- **Fonts**: `geist` `1.10.0` (`GeistSans`) already bundled. `Instrument Serif` is not yet configured.
- **Data / Forms / Charts**: `@tanstack/react-query` `5.108.7`, `react-hook-form` `7.93.0`, `@hookform/resolvers` `7.0.13`, `zod` `4.6.7`, `recharts` `3.11.3`, `lucide-react` `1.90.0`.
- **Animation**: No motion library installed (`motion` is absent from `package.json`; approved for E1).
- **Strict CSP (`src/proxy.ts`)**:
  - `script-src 'self' 'nonce-...' 'strict-dynamic'`
  - `style-src 'self' 'nonce-...'` in production (`'unsafe-inline'` only in dev)
  - `font-src 'self'`, `img-src 'self' data:`, `connect-src 'self'`, `worker-src 'self'`
  - **Audit finding**: Fonts must be self-hosted (`next/font/google` or local `.woff2`). Inline `style` attributes in SSR markup and any runtime style injection must be verified against production CSP (`next build && next start`).

## 2. Route & Layout Inventory

### Public / Auth / System Routes
- `src/app/layout.tsx`: Root HTML (`lang="id"`, `data-theme`, `themeColor: "#0B3D2E"`, `GeistSans.variable`, mounts `<PwaRuntime />`).
- `src/app/page.tsx`: Root redirect/entry.
- `src/app/login/page.tsx`: Owner email/password login (`LoginForm`).
- `src/app/onboarding/page.tsx`: Staged setup + optional opening wallets.
- `src/app/tentang/page.tsx` & `src/app/gmail/privacy/page.tsx`: Public OAuth homepage and Gmail privacy disclosures (verified HTTP 200 in production; preserve URLs).
- `src/app/manifest.ts`: PWA manifest (`id: "/"`, `start_url: "/home"`, `scope: "/"`, `display: "standalone"`, `lang: "id"`, `background_color: "#F2F4EF"`, `theme_color: "#0B3D2E"`).
- `src/app/loading.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`: Root fallbacks.

### Protected App Routes (`src/app/(app)/`)
- `layout.tsx`: Server Component calling `requireAccount()`, computing Indonesian greeting (`Selamat pagi/siang/sore/malam`), mounting `FinancialQueryProvider` → `NotificationRuntime` → `ProtectedPageRecovery` → `GmailAppOpen` → `AppShell`.
- `loading.tsx`: Generic single-bar `<span className="skeleton">` with `"Memuat halaman…"`.
- `/home` (`home/page.tsx`): Server loads `readWealth(client)` + `summarize(wealth.budget)`, renders `<HomeDashboard />`, primary `<GoalCard />`, and setup status card.
- `/activity` (`activity/page.tsx`): Server loads wallets, categories, and transactions (or Gmail sync/runs/review when `?tab=sync`), renders `<ActivityPane />` or `<SyncPane />`.
- `/activity/wallets/[id]` (`activity/wallets/[id]/page.tsx`): Wallet detail, reconciliation, and scoped transactions.
- `/activity/transactions/[id]` (`activity/transactions/[id]/page.tsx`): Deep-link transaction detail.
- `/plan` (`plan/page.tsx`): Server loads `readBudget(client, on)`, renders `<BudgetPage />`.
- `/wealth` (`wealth/page.tsx`): Server loads `readWealth(client)`, renders `<WealthPane />` (`overview | goals | portfolio | projection`).
- `/wealth/goals/[id]` (`wealth/goals/[id]/page.tsx`): Individual goal detail, allocate/release/contribute, contribution history.
- `/assistant` (`assistant/page.tsx`): Unavailable placeholder (`EmptyState` — M8 not implemented).
- `/notifications` (`notifications/page.tsx`): Notification Center (`?view=settings` shows preferences + push device enrollment).
- `/notifications/open/[id]` (`notifications/open/[id]/page.tsx`): Authenticated push deep-link resolver.
- `/settings` (`settings/page.tsx`) & `/profile` (`profile/page.tsx`): Account settings, profile edit, `InstallHelp`, `LogoutButton`.

## 3. Shared UI, Styling & Data-Fetching Inventory

- **Shell (`src/components/shell.tsx`, 87 lines)**: Generic sticky header + 5-tab bottom bar (mobile) / `232px` left rail (`>= 960px`) + native `<dialog className="profile-sheet">`.
- **Primitives (`src/components/ui/primitives.tsx`, 44 lines)**: `Card`, `Button`, `Field`, `EmptyState`, `BrandMark`.
- **Interaction (`src/modules/ledger/activity/interaction.tsx`, 101 lines)**: Native `<dialog>`-based `Sheet` (no spring, no drag-to-dismiss), `useLedgerAction` (enforces `Idempotency-Key` UUID per normalized payload signature, prevents duplicate submit via `busy` ref, invalidates `financialQueryKey`, calls `router.refresh()`), `Feedback`, `FormFooter`.
- **Query (`src/components/financial-query.tsx`, `src/modules/budget/query.ts`)**: `QueryClient` with default options; `useFinancialSummary` seeds `initialData` from SSR (`staleTime: 15_000`, key `["financial-summary", "current" | on]`).
- **Styling (`src/app/globals.css`, 294 lines)**: Light/dark emerald-green palette (`#0B3D2E` slab, `#c8f26a` lime, `#0b5d45`/`#36cb91` brand). All copy is Indonesian.
- **Formatting (`src/modules/account/settings/format.ts`, `src/modules/ledger/domain/presentation.ts`)**: Exact `BigInt` IDR formatting, but `en-US` adds a space after `Rp` and all labels/dates default to `id-ID` Indonesian.
- **Charts (`src/modules/budget/dashboard/chart.tsx`, 54 lines)**: Recharts `BarChart` / `LineChart` wrapped in `ResponsiveContainer` with accessible `<details>` data table fallback.
- **PWA / Offline (`public/sw.js`, `public/offline.html`, `src/modules/pwa/runtime.tsx`)**:
  - Service Worker caches **only** `/offline.html`, `/offline.css`, `/icons/compound-192.png`. All `/api/*` and RSC requests are `no-store`.
  - When `navigator.onLine === false`, `<PwaRuntime />` mounts `.pwa-offline`, which conceals all private content (`body:has(.pwa-offline) > :not(.pwa-offline) { visibility: hidden; }`).
  - `ProtectedPageRecovery` revalidates on `pageshow` / history restoration.

## 4. Gaps, Risks & Automated Tests

- **Loading states**: Only a single generic `.skeleton` bar in `loading.tsx`. No component-matched skeletons, no shared skeleton-to-loaded geometry, no `.skm` masking system.
- **Language**: 100% of current UI strings, metadata, validation messages (`contracts.ts`), server error fallbacks (`client-api.ts`, `interaction.tsx`), `public/offline.html`, and `public/sw.js` fallback push copy are in Indonesian.
- **Automated tests**:
  - Unit (`tests/unit/*.test.ts`): 6 files, 51 tests (settings, ledger, budget, gmail, goals, notifications).
  - Integration (`tests/integration/*.test.ts`): 6 files (36 tests in MVP QA baseline; requires local Supabase).
  - E2E (`tests/e2e/m0.spec.ts`–`m5.spec.ts`): 6 Playwright files (11 tests in MVP QA baseline; selectors rely on Indonesian text/labels and will need clean English/Experience 2.0 updates without weakening functional assertions).
