import Link from "next/link";
import { requireAccount } from "@/modules/account/auth/session";
import { LedgerError, readLedger } from "@/modules/ledger/domain/views";
import { dateLabel, money, transactionAmount, transactionLabel } from "@/modules/ledger/domain/presentation";
import { EmptyCard } from "@/lib/loading/skeleton";
import { z } from "zod";

export const metadata = { title: "Transaction" };

export default async function TransactionPage({ params }: PageProps<"/activity/transactions/[id]">) {
  const { client, account } = await requireAccount();
  const { id } = await params;
  const transaction = z.uuid().safeParse(id).success
    ? await readLedger(client, "transaction", { id }).catch((error: unknown) => {
        if (error instanceof LedgerError && error.code === "not_found") return null;
        throw error;
      })
    : null;
  const { timezone } = account.settings;

  if (!transaction) {
    return (
      <EmptyCard
        title="Transaction unavailable"
        description="Open Activity to view your available ledger history."
        action={
          <Link href="/activity" className="b-btn" data-variant="primary">
            Back to Activity
          </Link>
        }
      />
    );
  }

  const signed = transactionAmount(transaction);
  const isPositive = transaction.type !== "TRANSFER" && BigInt(signed) > 0n;

  return (
    <section className="b-card-s grid gap-4">
      <div className="text-center">
        <p className={`num text-[36px] font-semibold leading-tight ${isPositive ? "pos" : "text-[var(--ink)]"}`}>
          {money(signed, "en-GB", transaction.type !== "TRANSFER")}
        </p>
        <h2 className="serif mt-1 text-[28px] leading-tight text-[var(--ink)]">
          {transaction.description || transactionLabel[transaction.type]}
        </h2>
        <p className="sub mt-1">
          {transaction.walletName}
          {transaction.toWalletName ? ` → ${transaction.toWalletName}` : ""} ·{" "}
          {dateLabel(transaction.effectiveAt, timezone)} WIB
        </p>
      </div>

      {transaction.replacementId ? (
        <Link href={`/activity/transactions/${transaction.replacementId}`} className="b-btn justify-self-start">
          Open replacement transaction
        </Link>
      ) : transaction.reversedById ? (
        <p className="form-note">This transaction has been reversed.</p>
      ) : null}
    </section>
  );
}
