import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Surface } from "@/components/ui/wallet-primitives";
import { requireAccount } from "@/modules/account/auth/session";

export const metadata = { title: "Assistant" };

export default async function Assistant() {
  await requireAccount();
  return (
    <Surface className="grid justify-items-center gap-3 py-8 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-[rgba(182,164,255,0.14)] text-[var(--lav)]">
        <Sparkles size={24} aria-hidden="true" />
      </span>
      <h2 className="serif text-3xl text-[var(--ink)]">Assistant isn’t available yet</h2>
      <p className="sub max-w-[360px]">
        Financial summaries and deterministic Q&amp;A (M8) are not enabled in this release. Your balances,
        budgets, and goals remain fully available across Home, Activity, Plan, and Wealth.
      </p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <Link href="/home" className="b-btn" data-variant="primary">
          Back to Home
        </Link>
        <Link href="/plan" className="b-btn" data-variant="ghost">
          Open Plan
        </Link>
      </div>
    </Surface>
  );
}
