import { z } from "zod";
import { requireAccount } from "@/modules/account/auth/session";
import { readBudget } from "@/modules/budget/server";
import { BudgetPage } from "@/modules/budget/budget-page";

export const metadata = { title: "Rencana" };

export default async function Plan({ searchParams }: { searchParams: Promise<{ on?: string }> }) {
  const { client } = await requireAccount();
  const params = await searchParams;
  const parsed = z.iso.date().safeParse(params.on);
  const data = await readBudget(client, parsed.success ? parsed.data : undefined);
  return <BudgetPage initial={data} />;
}
