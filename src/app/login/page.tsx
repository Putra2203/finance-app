import { redirect } from "next/navigation";
import { BrandMark } from "@/components/ui/primitives";
import { Surface } from "@/components/ui/wallet-primitives";
import { accountDestination } from "@/modules/account/auth/redirect";
import { getSession } from "@/modules/account/auth/session";
import { LoginForm } from "@/modules/account/auth/login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; access?: string }> }) {
  const query = await searchParams;
  const session = await getSession();
  if (session.status === "active") {
    redirect(accountDestination(query.next, session.account.onboarding.completedAt ? "/home" : "/onboarding"));
  }
  const error = {
    configuration: "Account service is not configured yet.",
    unavailable: "Account service is temporarily unavailable. Please try again later.",
    forbidden: "This account does not have access to Compound.",
    unauthenticated: query.access === "denied" ? "This account does not have access to Compound." : null,
  }[session.status];

  return (
    <main className="auth-frame relative z-10">
      <div className="b-desk" aria-hidden="true" />
      <div className="hero welcome-hero">
        <BrandMark />
        <h1 className="serif">Compound</h1>
        <p className="sub">Personal finance, one deliberate step at a time.</p>
      </div>
      <Surface className="grid gap-4">
        <div>
          <h2 className="serif text-3xl text-[var(--ink)]">Sign in</h2>
          <p className="sub mt-0.5">Use your owner account to open Compound.</p>
        </div>
        {error && (
          <p className="form-note" role="status">
            {error}
          </p>
        )}
        {session.status !== "configuration" && <LoginForm next={accountDestination(query.next, "") || undefined} />}
      </Surface>
    </main>
  );
}
