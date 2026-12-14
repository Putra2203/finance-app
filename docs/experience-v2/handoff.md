# Experience 2.0 Session Handoff

## Current State

- **Branch**: `experience-v2` (not merged into `main`, not deployed).
- **Release Verdict**: **`EXPERIENCE V2 READY WITH CONDITIONS`** — see [RELEASE_REPORT.md](RELEASE_REPORT.md).
- **Resolved in Release-Condition Pass**:
  - Production build verified via `npx next build --webpack` (44/44 routes, TypeScript clean, `Instrument Serif` self-hosted).
  - Restored per-item `Mark read` / `Mark unread` button in `src/modules/notifications/client/center.tsx`.
  - Updated all 6 Playwright E2E specs (`tests/e2e/m0.spec.ts`–`m5.spec.ts`) to Experience 2.0 English / Direction B selectors while preserving 100% of assertions.
  - Verified `npm run lint` PASS, `npm run typecheck` PASS, `npm run test` PASS (7 files, **60/60** tests), and 100% production compatibility (0 migrations/API/CSP/infra changes).

## Remaining Conditions Before Step 12 (Final Production Release)

1. Start local Supabase and run `npm run test:integration` and `npm run test:e2e` (plus live `next start` CSP check).
2. Confirm the Physical iPhone 12 PWA checklist in [RELEASE_REPORT.md](RELEASE_REPORT.md#5-physical-iphone-12-owner-verification-checklist-open).
