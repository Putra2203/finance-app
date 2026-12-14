import { requireAccount } from "@/modules/account/auth/session";
import { summarize } from "@/modules/budget/summary";
import { readWealth } from "@/modules/goals/server";
import { HomeDashboard } from "@/modules/budget/dashboard/home";

export const metadata = { title: "Home" };

export default async function Home() {
  const { account, client } = await requireAccount();
  const wealth = await readWealth(client);
  const initial = summarize(wealth.budget);
  const primaryGoal = wealth.goals.find((item) => item.primary && item.status === "active") ?? null;

  return (
    <HomeDashboard
      initial={initial}
      timezone={account.settings.timezone}
      primaryGoal={primaryGoal}
      onboardingCompleted={Boolean(account.onboarding.completedAt)}
    />
  );
}
