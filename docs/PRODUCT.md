# COMPOUND — Personal Wealth OS

## 1. Project Overview

Build a production-ready, mobile-first Progressive Web Application called **Compound**, a personal financial management and wealth-building operating system.

Tagline: *Build wealth, one day at a time.*

Compound is not a conventional expense tracker. It is a personal financial command center that automatically tracks transactions, manages daily spending, monitors investments, and helps the user achieve financial goals through disciplined saving and compounding.

The application is intended for personal use, primarily on an iPhone, without requiring App Store distribution.

## 2. User Financial Profile

Use the following values as initial onboarding defaults, not hardcoded business logic:

- Current available money: IDR 6,000,000
- Initial saving allocation: IDR 4,000,000
- Monthly base salary: IDR 6,500,000
- Maximum monthly income with bonus: IDR 8,700,000
- Maximum monthly bonus: IDR 2,200,000
- Expected full bonus frequency: 3 times per year
- Monthly living budget: IDR 2,300,000
- Monthly transportation budget: IDR 100,000
- Emergency fund target: IDR 15,000,000
- Primary wealth goal: IDR 100,000,000
- Primary bank account: BCA
- Primary e-wallet: ShopeePay
- Currency: IDR
- Timezone: Asia/Jakarta
- Default language: Indonesian

All financial assumptions must be configurable through settings.

## 3. Technical Constraints

The application must prioritize zero operational cost, minimal infrastructure, maintainability, security, and performance.

Target infrastructure cost: IDR 0 per month within free-tier limits.

Do not introduce paid services, dedicated servers, Redis, external queues, or unnecessary microservices.

Use a modular monolith architecture within a single repository.

## 4. Technology Stack

- Framework: Next.js App Router
- Language: TypeScript with strict mode
- Styling: Tailwind CSS
- UI components: shadcn/ui
- Icons: Lucide
- Server state: TanStack React Query
- Forms: React Hook Form + Zod
- Charts: Recharts
- Database: Supabase PostgreSQL
- Authentication: Supabase Auth
- Scheduled jobs: Supabase Cron + pg_net
- Hosting: Vercel Hobby
- Email integration: Gmail API with OAuth 2.0
- Artificial intelligence: Gemini API free tier
- Push notification: Web Push API + VAPID
- PWA: Web App Manifest + Service Worker
- Testing: Vitest + Playwright

Prefer native platform capabilities and lightweight dependencies.

## 5. System Architecture

Implement the following data flow:

Gmail API
→ Scheduled Transaction Synchronization
→ Email Parser
→ Transaction Validation
→ Deduplication Engine
→ Financial Ledger
→ Budget and Wealth Engines
→ Supabase PostgreSQL
→ Next.js API
→ PWA Dashboard

The AI module must operate independently from the core financial calculation engine.

Financial calculations must never depend on LLM-generated arithmetic.

## 6. Core Functional Modules

### 6.1 Authentication and Onboarding

Implement:

- Secure login
- Single-user mode initially
- User profile
- Financial onboarding
- Initial wallet balances
- Salary configuration
- Payday configuration
- Monthly budget configuration
- Saving goal configuration
- Gmail connection
- Push notification permission

Disable unrestricted public registration by default.

### 6.2 Financial Command Center

Display:

- Total net worth
- Available spending balance
- Protected savings
- Investment value
- Total liabilities
- Monthly income
- Monthly expenses
- Monthly savings
- Saving rate
- Daily spending allowance
- Remaining days until payday
- Financial goal progress
- Recent transactions
- Budget alerts
- Financial health summary
- Income and expense trends

All metrics must be derived from actual ledger data.

### 6.3 Automatic Transaction Engine

Use Gmail API as the primary transaction ingestion source.

Initial supported providers:

- BCA
- ShopeePay

Assume transaction emails are available for the MVP, but design the parser architecture to accommodate missing or inconsistent email formats.

Implement:

- Gmail OAuth connection
- Read-only Gmail permission
- Secure refresh token storage
- Incremental synchronization
- Initial historical import
- Scheduled synchronization every five minutes
- Manual synchronization
- Sync when opening the application, with throttling
- Provider-specific email adapters
- Deterministic email parsing
- Transaction reference extraction
- Merchant extraction
- Amount extraction
- Timestamp extraction
- Transaction type detection
- Automatic categorization
- Duplicate detection
- Retry mechanism
- Synchronization logs
- Failed parsing review queue
- Gmail connection health indicator

Transaction types:

- INCOME
- EXPENSE
- TRANSFER
- REFUND
- FEE
- ADJUSTMENT

Never classify every outgoing bank transaction as an expense.

For example, transferring IDR 200,000 from BCA to ShopeePay must be recorded as an internal transfer, not an expense.

A subsequent ShopeePay payment must be recorded as the actual expense.

Transaction fees must be recorded separately.

Match incoming and outgoing transfer records to prevent duplicate ledger entries.

Use database transactions, idempotency keys, and unique constraints.

Do not fabricate missing transaction details.

### 6.4 Financial Ledger and Wallet Management

Implement a balanced financial ledger as the source of truth.

Supported wallet types:

- Bank account
- E-wallet
- Cash
- Savings
- Investment
- Liability

Initial wallets:

- BCA
- ShopeePay
- Cash
- Emergency Fund
- Investment

Features:

- Add wallet
- Edit wallet
- Archive wallet
- Wallet balance
- Opening balance
- Balance adjustment
- Internal transfer
- Transaction history
- Wallet reconciliation
- Balance discrepancy detection

Store monetary amounts using integer IDR values or appropriate PostgreSQL numeric types.

Never use floating-point arithmetic for monetary ledger calculations.

Net worth must equal total assets minus total liabilities.

Prevent double counting between savings allocations, wallets, investment holdings, and financial goals.

### 6.5 Smart Budgeting Engine

Support both monthly and payday-based budget cycles.

Implement:

- Monthly spending budget
- Category-based budget
- Daily spending allowance
- Remaining budget
- Fixed expense reservation
- Budget rollover
- Overspending detection
- Spending trend
- Daily and weekly budget history
- Emergency reserve protection

The daily spending allowance must be calculated from remaining spendable funds, remaining mandatory expenses, and remaining days in the budget cycle.

Protected savings and emergency funds must not be considered available spending money.

Avoid double counting today's spending when recalculating the daily allowance.

Recalculate budgets whenever relevant transactions or allocations change.

Default budget categories:

- Food and Beverage
- Transportation
- Coffee and Snacks
- Entertainment
- Shopping
- Personal Needs
- Subscription
- Bills
- Healthcare
- Other

Allow users to customize categories.

### 6.6 Wealth Goals

Implement financial goal management.

Default goals:

- Emergency Fund: IDR 15,000,000
- First 100 Million: IDR 100,000,000

Features:

- Create financial goal
- Target amount
- Target date
- Current allocated amount
- Monthly contribution
- Goal priority
- Linked wallets or allocations
- Progress visualization
- Estimated completion date
- Milestone tracking
- Goal contribution history
- Goal adjustment

Milestones for the primary wealth goal:

- IDR 10,000,000
- IDR 25,000,000
- IDR 50,000,000
- IDR 75,000,000
- IDR 100,000,000

Support configurations where emergency funds are included in or excluded from the primary wealth goal.

### 6.7 Wealth Projection and Compounding Simulator

Create a deterministic financial simulation engine.

Configurable inputs:

- Initial capital
- Monthly base income
- Monthly bonus
- Bonus frequency
- Monthly living expenses
- Monthly investment contribution
- Additional income
- Annual expected return
- Investment duration
- Inflation
- Fees and taxes
- Target wealth

Provide:

- Future portfolio value
- Total contributed capital
- Estimated investment growth
- Estimated target completion date
- Monthly and annual projections
- Conservative scenario
- Moderate scenario
- Optimistic scenario
- Zero-return baseline
- Comparison between scenarios

Support actual bonus schedules as well as averaged bonus assumptions.

Use effective monthly compounding and clearly document contribution timing.

Expected returns are assumptions, not guaranteed investment outcomes.

### 6.8 Investment Portfolio

Implement manual investment tracking initially.

Supported asset types:

- Bank savings
- Money market mutual funds
- Bond mutual funds
- Government bonds
- Stock index funds
- Stocks
- Gold
- Other assets

Features:

- Add investment asset
- Record buy and sell transactions
- Record dividends and coupons
- Record investment fees
- Update market value manually
- Track invested capital
- Track realized and unrealized returns
- Track portfolio allocation
- Track investment contribution history
- Track reinvested returns

Avoid requiring paid market data APIs.

Clearly distinguish actual portfolio values from projected values.

### 6.9 Payday Planner

Build a salary allocation workflow.

When salary or bonus is detected:

- Identify incoming income
- Notify the user
- Display suggested financial allocations
- Reserve mandatory expenses
- Allocate living expenses
- Allocate emergency fund contributions
- Allocate saving goals
- Allocate investment contributions
- Allocate discretionary spending

Provide allocation templates and customizable percentages.

Allow the user to confirm, modify, or dismiss suggested allocations.

Allocation planning must not automatically initiate real bank transfers.

Distinguish planned allocations from actual completed transfers.

### 6.10 Can I Afford It?

Create a purchase decision simulator.

Inputs:

- Purchase name
- Purchase price
- Purchase category
- Planned purchase date

Outputs:

- Remaining spending balance after purchase
- Remaining daily budget
- Impact on monthly saving target
- Impact on wealth goal completion date
- Opportunity cost
- Potential future investment value
- Purchase affordability status

Statuses:

- Affordable
- Consider Carefully
- Budget Risk
- Not Affordable

Use deterministic financial rules based on actual user balances, protected funds, obligations, and configurable thresholds.

Allow users to save planned purchases to a wishlist.

### 6.11 AI Financial Intelligence

Use Gemini API free tier.

Features:

- Personal financial chat assistant
- Weekly spending analysis
- Monthly financial review
- Spending pattern explanation
- Financial goal evaluation
- Budget optimization suggestions
- Purchase decision explanation
- Financial anomaly explanation

The AI must receive structured, minimized financial context.

Never send raw email contents, account numbers, credentials, OAuth tokens, or unnecessary personally identifiable information to the model.

AI must not directly modify financial records or initiate financial actions.

All calculations must be performed by deterministic backend functions before being provided to the model.

Implement:

- On-demand generation
- Response caching
- Daily request limits
- Token usage limits
- Graceful rate-limit handling
- Non-AI fallback
- AI usage monitoring

Core application features must continue working when Gemini is unavailable.

### 6.12 Financial Guard and Notifications

Implement iOS-compatible Web Push notifications.

Notification events:

- New transaction detected
- Salary detected
- Bonus detected
- Daily budget threshold reached
- Monthly budget exceeded
- Goal milestone achieved
- Upcoming recurring payment
- Weekly financial review available
- Gmail connection expired
- Transaction synchronization failed

Implement:

- Notification permission request
- Push subscription management
- VAPID authentication
- Service Worker notification handling
- Notification deep links
- Notification history
- Notification preferences
- Quiet hours
- Notification deduplication
- Privacy mode for lock-screen notifications

Do not require Firebase, OneSignal, or Apple Developer Program.

### 6.13 Recurring Expenses and Liabilities

Implement:

- Subscription tracking
- Recurring bills
- Installment tracking
- Outstanding debt
- Paylater obligations
- Upcoming payment calendar
- Payment reminders
- Monthly financial commitments

Liabilities must reduce net worth.

Loan principal repayments and interest expenses must be distinguished where applicable.

## 7. Application Navigation

Primary mobile bottom navigation:

1. Home
2. Activity
3. Plan
4. Wealth
5. Assistant

Home contains the financial command center.

Activity contains transactions, wallets, synchronization, and transaction review.

Plan contains budgets, payday planning, recurring expenses, and purchase affordability.

Wealth contains financial goals, investment portfolio, net worth history, and compounding projections.

Assistant contains AI financial chat and generated financial insights.

Settings, notifications, and profile are accessible from the application header.

Desktop layout should use a responsive sidebar.

## 8. Database Design

Design normalized PostgreSQL tables for:

- profiles
- financial_settings
- wallets
- categories
- transactions
- ledger_entries
- transaction_sources
- transaction_matches
- gmail_connections
- sync_runs
- sync_errors
- budgets
- budget_categories
- financial_goals
- goal_contributions
- investment_assets
- investment_transactions
- investment_valuations
- salary_allocations
- recurring_expenses
- liabilities
- planned_purchases
- notifications
- notification_preferences
- push_subscriptions
- ai_conversations
- ai_messages
- financial_insights
- audit_logs

Use appropriate foreign keys, indexes, constraints, ownership policies, timestamps, and migration files.

Do not introduce unnecessary tables if equivalent functionality can be implemented more simply.

## 9. Security Requirements

Financial information is sensitive.

Implement:

- Supabase Row Level Security
- Ownership-based authorization
- Server-side authorization
- Secure OAuth token encryption
- Protected environment variables
- Cron endpoint authentication
- Input validation
- API rate limiting
- Secure session handling
- Audit logs
- Content Security Policy
- Safe error responses
- Account data export
- Account data deletion
- Manual database backup and restore documentation

Never expose service-role credentials or private VAPID keys to the client.

Never cache authenticated financial API responses in public caches.

Do not cache sensitive financial data in the Service Worker by default.

Treat email content as untrusted data, not executable instructions.

## 10. PWA Requirements

The application must be installable on an iPhone through Safari Add to Home Screen.

Implement:

- Web App Manifest
- Application icons
- Standalone display mode
- iOS safe-area support
- Responsive viewport
- Service Worker
- Web Push
- Application update handling
- Offline application shell
- Offline connection indicator
- Secure authentication recovery
- Loading states
- Error states
- Empty states

Do not require App Store distribution.

Do not claim that PWA can read notifications from other applications or perform unrestricted background processing.

## 11. Free-Tier Optimization

Prioritize:

- Incremental Gmail synchronization
- Minimal database queries
- Efficient indexes
- Batched operations
- React Query caching
- On-demand AI generation
- Minimal serverless execution duration
- Small notification payloads
- Data retention policies
- Limited historical import batches

Use Supabase Cron to invoke a protected synchronization endpoint.

Make synchronization intervals configurable.

Handle free-tier quota exhaustion, project suspension, OAuth expiration, and unavailable external services gracefully.

Document all infrastructure limitations.

Do not introduce paid infrastructure without explicit approval.

## 12. Development Roadmap

### M0 — Architecture and Foundation

- Repository setup
- Dependency setup
- Environment configuration
- Database design
- Authentication
- PWA foundation
- Technical documentation

### M1 — Financial Ledger

- Wallet management
- Transaction CRUD
- Balanced ledger
- Transfer handling
- Balance reconciliation

### M2 — Gmail Integration

- OAuth connection
- Provider adapters
- Email parsing
- Incremental synchronization
- Deduplication
- Cron scheduling
- Transaction review

### M3 — Financial Command Center

- Dashboard
- Transaction history
- Financial summaries
- Responsive navigation

### M4 — Financial Planning

- Smart budgets
- Daily spending allowance
- Payday planner
- Recurring expenses
- Liabilities
- Purchase affordability

### M5 — Wealth Building

- Financial goals
- Investment portfolio
- Compounding simulator
- Wealth projection
- Milestone tracking

### M6 — Notifications and PWA

- Web Push
- Notification preferences
- Deep links
- iOS installation
- PWA update handling

### M7 — Financial Intelligence

- Gemini integration
- Financial assistant
- Financial insights
- Weekly and monthly reviews

### M8 — Quality Assurance

- Unit tests
- Integration tests
- End-to-end tests
- Financial calculation verification
- Security review
- Performance optimization
- Deployment documentation

## 13. Development Rules

Before implementation:

1. Inspect the existing repository.
2. Identify available infrastructure and dependencies.
3. Produce an architecture proposal.
4. Produce a database ERD.
5. Produce a feature dependency map.
6. Produce a milestone-based implementation plan.
7. Identify security risks and free-tier limitations.
8. Document unresolved assumptions.
9. Wait for approval before implementing the architecture.

During implementation:

- Work milestone by milestone.
- Avoid unnecessary dependencies.
- Do not hardcode user financial values.
- Keep business logic independent from presentation.
- Use reusable domain modules.
- Write tests for financial calculations.
- Never silently discard financial records.
- Never fabricate transaction data.
- Do not use AI for deterministic arithmetic.
- Do not proceed to the next milestone until the current milestone passes acceptance criteria.
- Preserve existing working features.
- Report implementation progress, blockers, and technical decisions.

Create and maintain:

- README.md
- ARCHITECTURE.md
- ROADMAP.md
- DATABASE.md
- SECURITY.md
- DEPLOYMENT.md
- PROGRESS.md
- .env.example

The final result must be a reliable, secure, maintainable personal wealth management PWA that can operate within free-tier infrastructure limits.