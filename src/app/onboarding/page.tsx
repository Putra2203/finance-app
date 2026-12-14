import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/ui/primitives";
import { Surface } from "@/components/ui/wallet-primitives";
import { requireAccount } from "@/modules/account/auth/session";
import { AccountForm } from "@/modules/account/settings/account-form";
import { formatIdr } from "@/modules/account/settings/format";
import { lastOnboardingStep } from "@/modules/account/settings/schema";
import { SetupAction } from "@/modules/account/settings/setup-action";

export const metadata = { title: "Initial setup" };

const steps = [
  { group: "income", title: "Your income", description: "Record your base salary, bonus expectations, and payday." },
  { group: "budget", title: "Living budget", description: "Save your monthly living budget and transport plan." },
  {
    group: "opening",
    title: "Opening funds",
    description: "Draft your starting funds and savings. Exact per-wallet balances are confirmed in Wallets.",
  },
  { group: "goals", title: "Financial goals", description: "Set your emergency fund and primary wealth target." },
] as const;

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { account } = await requireAccount();
  if (account.onboarding.completedAt) redirect("/home");

  const query = await searchParams;
  const requested = Number(query.step);
  const step =
    Number.isInteger(requested) && requested >= 0 && requested <= account.onboarding.step
      ? requested
      : account.onboarding.step;
  const totalSteps = lastOnboardingStep + 1;
  const { settings } = account;
  const section = steps[step - 1];

  return (
    <main className="auth-frame relative z-10">
      <div className="b-desk" aria-hidden="true" />
      <div className="setup-top">
        {step > 0 ? (
          <Link href={`/onboarding?step=${step - 1}`} className="b-rnd" aria-label="Back">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
        ) : (
          <span className="setup-spacer" />
        )}
        <div
          className="setup-progress"
          role="progressbar"
          aria-label="Setup progress"
          aria-valuenow={step + 1}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
        >
          {Array.from({ length: totalSteps }, (_, index) => (
            <span key={index} data-current={index <= step} />
          ))}
        </div>
        <span className="label">
          {step + 1}/{totalSteps}
        </span>
      </div>

      {step === 0 && (
        <>
          <section className="hero welcome-hero">
            <BrandMark />
            <h1 className="serif">Compound</h1>
            <p className="sub">Personal finance, one deliberate step at a time.</p>
          </section>
          <div className="setup-content">
            <h2 className="serif text-3xl">Initial setup</h2>
            <p className="sub">Set up your income, budget, and financial goal defaults.</p>
          </div>
          <div className="setup-actions">
            <SetupAction nextStep={1} />
            <Link className="b-btn" data-variant="ghost" href="/home">
              Continue later
            </Link>
          </div>
        </>
      )}

      {section && (
        <div className="setup-content">
          <div>
            <h1 className="serif text-4xl">{section.title}</h1>
            <p className="sub mt-2">{section.description}</p>
          </div>
          {section.group === "opening" && (
            <p className="form-note">
              Suggested wallets include BCA, ShopeePay, Cash, Emergency Fund, and Mutual Funds.
            </p>
          )}
          <Surface>
            <AccountForm account={account} group={section.group} nextStep={step + 1} />
          </Surface>
          <Link className="b-btn" data-variant="ghost" href="/home">
            Continue later
          </Link>
        </div>
      )}

      {step === lastOnboardingStep && (
        <div className="setup-content">
          <section className="hero welcome-hero">
            <BrandMark />
            <h1 className="serif">Review your setup</h1>
            <p className="sub">You can edit any of these anytime in Settings.</p>
          </section>
          <div className="tile-grid">
            {[
              ["Max monthly income", settings.maximumMonthlyIncomeIdr],
              ["Living budget", settings.livingBudgetIdr],
              ["Planned savings", settings.proposedSavingsIdr],
              ["Primary target", settings.wealthTargetIdr],
            ].map(([label, amount]) => (
              <div className="tile" key={label}>
                <small className="label">{label}</small>
                <strong className="num">{formatIdr(amount)}</strong>
              </div>
            ))}
          </div>
          <p className="form-note">
            Payday: {settings.payday ?? "Not set"}. Confirm your actual wallet balances inside Wallets.
          </p>
          <SetupAction nextStep={lastOnboardingStep} complete />
          <Link className="b-btn" data-variant="ghost" href="/activity?tab=wallets">
            Open Wallets to confirm balances
          </Link>
          <Link className="b-btn" data-variant="ghost" href="/activity?tab=sync">
            Configure Gmail sync (optional)
          </Link>
          <Link className="b-btn" data-variant="ghost" href="/notifications?view=settings">
            Configure notifications (optional)
          </Link>
        </div>
      )}
    </main>
  );
}
