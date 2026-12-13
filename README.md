# Compound

Compound is a personal finance app built with Next.js, TypeScript, Tailwind and Supabase. M0 provides owner login, account settings, editable onboarding drafts, and the responsive shell documented in [DESIGN](docs/DESIGN.md).

## Run locally

Use Node.js 22+, npm, Docker, and the Supabase CLI through `npx`.

```sh
npm ci
npx supabase start
cp .env.example .env.local
```

Copy the API URL and publishable key from `npx supabase status` into `.env.local`. Leave `APP_ORIGIN=http://127.0.0.1:3000` for the commands below. The app accepts the legacy local anon key as well. Keep admin keys out of the app environment.

Open local Studio at `http://127.0.0.1:54323`. In **Authentication → Users**, create an email/password user with email confirmed. Use a strong password of at least 12 characters. In SQL Editor, replace the sample UUID with the new user's ID and set the display name.

```sql
insert into public.profiles (user_id, display_name)
values ('00000000-0000-0000-0000-000000000000', 'Your Name');
```

The profile insert creates editable financial defaults and reserves the single owner slot. Public signup and anonymous sign-in are disabled. Onboarding saves drafts, with wallet balances and their opening dates to be confirmed in M1.

```sh
npm run dev -- --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000/login`. Use that hostname throughout so same-origin writes and cookies work.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The real auth and browser suites require a **disposable local** Supabase stack with all migrations applied, the owner slot empty, and `psql` on PATH. Use a separate Supabase work directory with a distinct `project_id` and unused ports, for example API `55321`, database `55322`, shadow database `55320` and Studio `55323`. The test runners reject the normal development API and database ports. They provision and clean up synthetic owner accounts. Run them sequentially.

Create an ignored `.env.test` with the following values from `npx supabase status -o env`. Use the local API URL, publishable or legacy anon key, local secret or legacy service-role key, and local DB URL respectively.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
TEST_SUPABASE_SERVICE_KEY=
TEST_SUPABASE_DB_URL=
```

```sh
npx playwright install chromium --only-shell
npm run test:integration
npm run test:e2e
```

Playwright serves the production build at `http://127.0.0.1:3100`. Coverage includes signup and Data API denial, owner isolation and stale JWT lockout, login and logout, onboarding resume, profile/settings edits, responsive navigation and manifest assets. The installed iPhone check is part of M5.

## Migrations and deployment

Migrations are ordered under [supabase/migrations](supabase/migrations/). Use `npx supabase db reset` only on a disposable local project to rehearse an empty database. Use reviewed forward migrations for hosted data. See [M0 hosted setup and account recovery](docs/DEPLOYMENT.md#m0-hosted-setup-and-account-recovery).
