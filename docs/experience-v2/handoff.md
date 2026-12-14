# Experience 2.0 Session Handoff

## Current State

- **All milestones E0–E8 are complete.**
- **Release Verdict**: **`EXPERIENCE V2 READY WITH CONDITIONS`** — see [RELEASE_REPORT.md](RELEASE_REPORT.md).
- **Verified in E8**:
  - `npm run lint`: PASS
  - `npm run typecheck`: PASS
  - `npm run test`: PASS (7 files, **60/60** tests, including canonical financial invariant test)
  - Zero modifications to `supabase/`, `src/app/api/`, `src/proxy.ts`, `next.config.ts`, or `design-exploration/`.
  - Not merged or deployed to production.

## Remaining Owner Actions Before Release

1. Run `npm run build` and smoke-test `npm run start` locally (outside loopback restriction) to verify production CSP with `motion/react` and self-hosted `Instrument Serif`.
2. Run `npm run test:integration` and update/run `npm run test:e2e` with English selectors + multi-viewport visual inspection (`320`, `390×844`, `430`, `768`, `800`, `1440`).
3. Confirm the Physical iPhone 12 PWA checklist in [RELEASE_REPORT.md](RELEASE_REPORT.md#9-physical-iphone-12-owner-verification-checklist-not-yet-confirmed).
