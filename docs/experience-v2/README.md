# Compound Experience 2.0 — Direction B: Neo Physical Wallet

This directory is the canonical planning, architecture, and execution record for transforming Compound's production frontend into **Experience 2.0** using the locked **Direction B — Neo Physical Wallet** design direction.

## Scope and Boundaries

- **Production frontend transformation** on top of the existing Next.js 16 App Router monolith, Supabase PostgreSQL ledger, Auth/RLS, Gmail sync, budgeting, goals, and Web Push / PWA infrastructure (M0–M5).
- **Locked visual source of truth**: `design-exploration/B-SPEC.md`, `design-exploration/shared/` (`shared.css`, `shared.js`), and `design-exploration/b-wallet/` (`index.html`, `b.css`, `b.js`). Original reference files are never modified.
- **Locked functional source of truth**: [PRODUCT](../PRODUCT.md), [ARCHITECTURE](../ARCHITECTURE.md), [DATABASE](../DATABASE.md), [API_CONTRACTS](../API_CONTRACTS.md), [SECURITY](../SECURITY.md), and [DEPLOYMENT](../DEPLOYMENT.md).
- **Out of scope**: Backend rewrites, schema/API changes without approval, M6–M9 features, and live production deployment during migration.

## Document Map

| Document | Purpose |
| --- | --- |
| [design-direction.md](design-direction.md) | Locked Direction B tokens, typography, material treatments, wallet card variants, and English formatting rules. |
| [frontend-audit.md](frontend-audit.md) | Inventory of existing routes, components, styling, data-fetching, CSP, PWA/offline behavior, and tests. |
| [component-mapping.md](component-mapping.md) | Route-by-route and component-by-component disposition (preserve, restyle, replace, consolidate, remove). |
| [experience-architecture.md](experience-architecture.md) | Server/Client boundaries, desktop three-column + mobile clasp shell, wallet identity mapping, and state flow. |
| [motion-system.md](motion-system.md) | Spring physics, durations, gesture physics, reduced motion, and CSP/performance constraints. |
| [loading-system.md](loading-system.md) | Component-matched skeleton architecture, async presentation state contract, and overlay rules. |
| [implementation-roadmap.md](implementation-roadmap.md) | Sequential E0–E8 milestones, dependencies, migration boundaries, and rollback safety. |
| [acceptance-criteria.md](acceptance-criteria.md) | Cross-cutting financial, visual, motion, loading, English, accessibility, and security release gates. |
| [visual-validation.md](visual-validation.md) | Viewport matrix, baseline vs. reference evidence, visual inspection protocol, and physical iPhone 12 checklist. |
| [decisions.md](decisions.md) | Prototype-vs-production conflict resolutions and architectural decisions (ADR-style). |
| [progress.md](progress.md) | Live milestone status, automated verification results, and blocker tracking. |
| [handoff.md](handoff.md) | Concise session-boundary handoff for Experience 2.0 execution. |
| [tasks/](tasks/) | Concise execution briefs for [E0](tasks/E0.md)–[E8](tasks/E8.md). |
