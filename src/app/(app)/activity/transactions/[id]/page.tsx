import Link from "next/link";
import { List } from "lucide-react";
import { z } from "zod";
import { Card,EmptyState } from "@/components/ui/primitives";
import { requireAccount } from "@/modules/account/auth/session";
import { LedgerError,readLedger } from "@/modules/ledger/domain/views";
import { money,transactionLabel,dateLabel } from "@/modules/ledger/domain/presentation";

export const metadata={title:"Detail transaksi"};
export default async function Transaction({params}:PageProps<"/activity/transactions/[id]">) {
  const {client,account}=await requireAccount();
  const {id}=await params;
  const transaction=z.uuid().safeParse(id).success?await readLedger(client,"transaction",{id}).catch((error:unknown)=>{
    if(error instanceof LedgerError&&error.code==="not_found")return null;
    throw error;
  }):null;
  const {locale,timezone}=account.settings;
  return <div className="view">
    {transaction?<Card className="form-stack">
      <h2>{transaction.description||transactionLabel[transaction.type]}</h2>
      <p className="amount">{money(transaction.amountIdr,locale)}</p>
      <p className="subtle">{transaction.walletName}{transaction.toWalletName?` → ${transaction.toWalletName}`:""} · {dateLabel(transaction.effectiveAt,timezone,locale)}</p>
      {transaction.replacementId?<Link href={`/activity/transactions/${transaction.replacementId}`}>Buka transaksi pengganti</Link>:
        transaction.reversedById?<p className="form-note">Transaksi ini sudah dibalik.</p>:null}
    </Card>:<EmptyState icon={List} title="Transaksi tidak tersedia" description="Buka aktivitas untuk melihat riwayat yang tersedia."/>}
  </div>;
}
