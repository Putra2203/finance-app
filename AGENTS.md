# Compound repository instructions

- Planning is complete when PROGRESS records it. Implementation starts only after the owner approves it. Follow the M0–M9 sequence and release gates in [ROADMAP](docs/ROADMAP.md).
- Start each session with this file, [PROGRESS](docs/PROGRESS.md), and the assigned [milestone task](docs/tasks/). Open only the linked sections needed for your task. Read [HANDOFF](docs/HANDOFF.md) at a session boundary. Consult a specific [PRODUCT](docs/PRODUCT.md) section if an unresolved requirement needs it. Routine sessions skip the full spec.
- Work on the assigned task IDs and owned paths. Coordinate changes to shared paths, migrations, and contracts with the milestone integrator. Keep a single repository and a modular Next.js App Router monolith with strict TypeScript.
- Keep production on free tiers. Add dependencies only for a concrete need. Keep external services optional for core workflows. Ask for approval before adding cost or changing approved scope.
- Use the balanced PostgreSQL ledger for financial truth. Use exact IDR arithmetic, enforce ownership and atomic writes, preserve posting history, and test retry behavior. Keep AI and UI out of calculations. Never guess missing transaction data.
- Default to Indonesian, IDR, and Asia/Jakarta via settings and seeded defaults. Treat Gmail, browser input, and model output as untrusted. Keep secrets and live financial examples out of the repository and session handoffs.
- Run the task's tests and applicable lint, types, and build checks. Record results, blockers, changed paths, and the next task in PROGRESS and HANDOFF. Gate the next milestone on acceptance and record design or contract changes in their canonical docs.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
