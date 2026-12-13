import Link from "next/link";
import { requireAccount } from "@/modules/account/auth/session";
import { summarize } from "@/modules/budget/summary";
import { readWealth } from "@/modules/goals/server";
import { GoalCard } from "@/modules/goals/wealth";
import { HomeDashboard } from "@/modules/budget/dashboard/home";

export const metadata = { title: "Beranda" };

export default async function Home() {
  const { account, client } = await requireAccount();
  const wealth = await readWealth(client);
  const initial = summarize(wealth.budget);
  const goal = wealth.goals.find(item=>item.primary && item.status==="active");
  return <>
    <HomeDashboard initial={initial} timezone={account.settings.timezone} />
    {goal && <div className="mt-4"><GoalCard goal={goal} on={initial.on}/></div>}
    <section className="card form-stack mt-4">
      <h2>{account.onboarding.completedAt ? "Pengaturan awal tersimpan" : "Siapkan Compound"}</h2>
      <Link className="button justify-self-start" data-variant="outline" href={account.onboarding.completedAt ? "/settings" : "/onboarding"}>
        {account.onboarding.completedAt ? "Buka pengaturan" : "Lanjutkan penyiapan"}
      </Link>
    </section>
  </>;
}
