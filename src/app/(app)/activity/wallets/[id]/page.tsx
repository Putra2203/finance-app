import { notFound } from "next/navigation";
import { requireAccount } from "@/modules/account/auth/session";
import { ActivityPane } from "@/modules/ledger/activity/activity-pane";
import { uuid } from "@/modules/ledger/domain/contracts";
import { LedgerError, listTransactions, readLedger } from "@/modules/ledger/domain/views";

export const metadata = { title: "Wallet detail" };

export default async function WalletDetail({ params }: { params: Promise<{ id: string }> }) {
  const { client, account } = await requireAccount();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const [wallet, list, categories, page, reconciliations] = await Promise.all([
    readLedger(client, "wallet", { id }), readLedger(client, "wallets"), readLedger(client, "categories"),
    listTransactions(client, { walletId: id }), readLedger(client, "reconciliations", { id }),
  ]).catch((error: unknown) => {
    if (error instanceof LedgerError && error.code === "not_found") notFound();
    throw error;
  });
  return <ActivityPane tab="wallets" wallet={wallet} list={list} categories={categories}
    transactions={page.items} nextCursor={page.nextCursor} filters={{ walletId: id }} reconciliations={reconciliations}
    locale={account.settings.locale} timeZone={account.settings.timezone} today="" />;
}
