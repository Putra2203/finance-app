# Roadmap

This sequence supersedes PRODUCT §12 and keeps the product feature requirements. M0–M5 form the first usable MVP. M9 is the final release gate after the remaining slices. Each slice has its own acceptance gate.

| Slice | Outcome | Depends on | Tasks |
| --- | --- | --- | --- |
| M0 | Foundation, owner authentication and settings | Planning approval | [M0](tasks/M0.md) |
| M1 | Balanced ledger, wallets, manual activity and reconciliation | M0 | [M1](tasks/M1.md) |
| M2 | Dashboard, monthly/payday budgets and daily allowance | M1 | [M2](tasks/M2.md) |
| M3 | Gmail OAuth, deterministic import and review | M1 contracts, M2 accepted. V03–V04 govern live acceptance. | [M3](tasks/M3.md) |
| M4 | Savings goals and wealth history | M1–M2 and M3 gate passed, including an owner-approved manual-only fallback if needed | [M4](tasks/M4.md) |
| M5 | Installable PWA, notification history and iPhone Web Push | M0–M4 | [M5](tasks/M5.md) |
| M6 | Payday allocation, obligations and purchase affordability | M2, M4–M5 | [M6](tasks/M6.md) |
| M7 | Manual investments, valuations and deterministic projections | M1, M4, M6 accepted | [M7](tasks/M7.md) |
| M8 | Optional Gemini explanations with deterministic fallback | M2, M4, M6–M7 | [M8](tasks/M8.md) |
| M9 | Cross-slice QA, privacy checks, recovery and deployment | M0–M8 | [M9](tasks/M9.md) |

```mermaid
flowchart LR
  M0 --> M1 --> M2 --> M3 --> M4 --> M5 --> M6 --> M7 --> M8 --> M9
  M1 -. posting contract .-> M3
  M2 -. financial read models .-> M6
  M3 -. sync events .-> M5
  M4 -. goal and wealth read models .-> M7
  M7 -. deterministic projections .-> M8
```

For the M3 fallback, record which live criteria are outstanding and obtain explicit owner approval before M4. Keep Gmail disabled and preserve the remaining MVP gates. M5 verifies the approved scope on the target iPhone. Before entering live financial data in the earlier owner deployment, establish the backup and restore gate in [DEPLOYMENT](DEPLOYMENT.md#backup-restore-and-outages). M9 repeats recovery checks against the complete release.

Use one focused Codex session per task or tightly coupled task group. Start with one implementation lane. Overlap only tasks explicitly marked eligible after their interface is frozen, with separate path ownership and a single integrator. The integrator owns shared migrations, generated types and acceptance checks. Use low effort for mechanical work, medium for bounded UI/integration, and high for financial invariants, OAuth, security and hard-to-reverse decisions. Keep acceptance evidence in [PROGRESS](PROGRESS.md). Stop at a gate if criteria fail or an approval is outstanding.
