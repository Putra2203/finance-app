# Compound Experience 2.0 — Release Report

| Field | Result |
| --- | --- |
| Design Direction | **Direction B — Neo Physical Wallet** (locked) |
| Branch / Base Commit | `experience-v2` (branched from `main` `465e98d`; not merged or deployed) |
| Scope | Milestones **E0–E8** + Release-Condition Hardening Pass |
| Report Date | 14 Dec 2026 (Asia/Jakarta) |
| Release Verdict | **`EXPERIENCE V2 READY WITH CONDITIONS`** |

---

## 1. Release Condition Tracking

| # | Original E8 Condition | Classification | Status | Resolution / Evidence |
| --- | --- | --- | --- | --- |
| C1 | Production build & self-hosted `Instrument Serif` compilation | Release blocker | **Resolved (build) / Open (live CSP)** | `npx next build --webpack` passed cleanly (Compiled in 3.7s, TypeScript 1.4s, 44/44 static pages, Proxy middleware intact, `Instrument Serif` self-hosted). Live runtime CSP console check under `npm run start` remains an external local check. |
| C2 | Local Supabase integration suite (`npm run test:integration`) | External verification requirement | **Open** | Local container `supabase_db_compound` is currently stopped (`StatusDbNotRunningError`); zero SQL migrations or API routes were modified (`git diff --stat` empty on `supabase/` and `src/app/api/`). Re-run once local Supabase is started. |
| C3 | Playwright E2E suite (`tests/e2e/m0.spec.ts`–`m5.spec.ts`) & visual regression | Release blocker (selectors) → External verification (run) | **Code resolved / Run open** | Restored per-item `Mark read` / `Mark unread` toggle in `src/modules/notifications/client/center.tsx` (caught during E2E audit) and updated all 6 Playwright specs (`m0`–`m5`) to Experience 2.0 English / Direction B selectors without weakening any functional, financial, or security assertions. Execution awaits local Supabase + Chromium run. |
| C4 | Physical iPhone 12 standalone PWA verification | External verification requirement (Owner) | **Open** | Cannot be marked passed without direct owner confirmation on physical iPhone 12 (checklist in §5). |

---

## 2. Automated Verification Results

| Check | Status | Evidence |
| --- | --- | --- |
| `npm run lint` | **PASS** | 0 errors, 0 warnings across `src`, `tests`, and config files |
| `npm run typecheck` | **PASS** | `next typegen && tsc --noEmit` passed cleanly (including all 6 updated E2E specs) |
| `npm run test` | **PASS** | 7 files, **60/60** Vitest unit tests passing (includes E8 canonical financial invariant scenario & SW isolation) |
| `npx next build --webpack` | **PASS** | Compiled in 3.7s, TypeScript 1.4s, 44/44 routes built, Proxy middleware intact |
| `npm run test:integration` | **Not executed** | Local Supabase container is stopped (`StatusDbNotRunningError`) |
| `npm run test:e2e` | **Not executed** | Requires running local Supabase + production server |

---

## 3. Production Compatibility Audit

Verified against the live hosted deployment (`finance.erdavid.my.id`, Vercel Hobby + Supabase Free):

| Surface | Compatibility | Evidence |
| --- | --- | --- |
| Database & RLS (`supabase/`) | **100% Compatible — 0 migrations** | Zero SQL/schema/RLS changes required. |
| API Contracts (`src/app/api/`) | **100% Compatible — 0 changes** | All M0–M5 endpoints, Zod contracts, and `Idempotency-Key` headers preserved. |
| Security & CSP (`src/proxy.ts`, `next.config.ts`) | **100% Compatible — 0 relaxations** | Strict nonce CSP (`font-src 'self'`, `style-src 'self' 'nonce-...'`), HSTS, `private, no-store`, and auth redirects untouched. `Instrument Serif` is self-hosted via `next/font/google`. |
| Gmail OAuth & Cron | **100% Compatible** | Callback `/api/gmail/callback`, public `/tentang` & `/gmail/privacy`, and `/api/internal/gmail/sync` untouched. |
| Web Push & VAPID | **100% Compatible** | Subscription enrollment, quiet hours, generic lock-screen preview defaults, `/notifications/open/[id]` deep links, and `/api/internal/notifications/dispatch` untouched. |
| PWA Manifest & Service Worker | **100% Compatible** | Manifest `id: "/"`, `start_url: "/home"`, `scope: "/"`, `display: "standalone"`, and icons preserved; `public/sw.js` public cache allowlist unchanged (`/offline.html`, `/offline.css`, `/icons/compound-192.png`); offline privacy concealment preserved (DEC-E01). |
| Vercel Build & Free Tier | **100% Compatible** | Only 1 free MIT runtime dependency added (`motion`); zero paid services or new environment variables required. |

---

## 4. Known Limitations & Non-Blocking Notes

- Default `next build` (Turbopack) hits `connect EPERM 127.0.0.1` only inside sandboxed runners that block loopback TCP for PostCSS workers; Vercel and normal local terminals permit loopback TCP, and `npx next build --webpack` verified full production compilation cleanly.
- M6–M9 features remain intentionally unimplemented (Assistant displays an explicit unavailable state; Wealth Portfolio tab displays an explicit M7 unavailable state).

---

## 5. Physical iPhone 12 Owner Verification Checklist (Open)

Do **not** mark passed without owner confirmation on a physical iPhone 12:
- [ ] Standalone PWA launch from Home Screen (manifest identity, icons, start URL `/home`).
- [ ] Safe areas (`env(safe-area-inset-*)`) & `100dvh` in portrait, landscape, and Safari chrome transitions.
- [ ] Wallet card stack drag physics vs. natural vertical page scrolling.
- [ ] Wallet Clasp Dock tap, long-press, swipe-up arc menu, and contextual action pill.
- [ ] Bottom sheet keyboard lift (`visualViewport`), drag-to-dismiss, and dirty-form discard confirmation.
- [ ] Component-matched skeleton transitions (no layout jump, no `Rp0` flash, smooth shimmer).
- [ ] iOS Reduce Motion disables travel, shimmer, and ambient glow while preserving all functionality.
- [ ] Web Push notification tap opens authenticated destination; offline mode conceals private financial data.
- [ ] Service Worker update prompt reloads cleanly after saving work.

---

## 6. Verdict & Required Pre-Release Commands

**Verdict: `EXPERIENCE V2 READY WITH CONDITIONS`**

All code-level release blockers are resolved and production compilation is verified. Before Step 12 (merge `experience-v2` → `main` and deploy), execute in a local terminal with local Supabase running:

```bash
npx supabase start
npm run test:integration
npm run build && npm run test:e2e
npx supabase stop
```

Then confirm the Physical iPhone 12 checklist above (e.g., on a Vercel Preview deployment of `experience-v2`).
