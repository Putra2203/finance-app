"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, Check, ChevronRight, ClipboardCheck, CreditCard,
  FolderOpen, Landmark, List, Pencil, Plus, ReceiptText, RotateCcw, Search, ShieldCheck, SlidersHorizontal,
  TrendingUp, Wallet as WalletIcon,
} from "lucide-react";
import { Button, Card, EmptyState, Field } from "@/components/ui/primitives";
import { transactionTypes, type Category, type Filters, type Reconciliation,
  type Transaction, type TransactionType, type Wallet, type WalletList } from "../domain/contracts";
import { dateLabel, money, transactionAmount, transactionLabel, walletLabel } from "../domain/presentation";
import { OpeningWalletsForm, ReconcileForm, WalletForm } from "../wallets/wallet-forms";
import { CategoryForm } from "./category-form";
import { Feedback, FormFooter, Sheet, fieldText, useLedgerAction } from "./interaction";
import { TransactionForm } from "./transaction-form";
import { providerName } from "@/modules/gmail/contracts";

const walletIcon = { BANK: Landmark, E_WALLET: CreditCard, CASH: Banknote, SAVINGS: ShieldCheck, INVESTMENT: TrendingUp, LIABILITY: ReceiptText };
const transactionIcon = {
  INCOME: ArrowDownLeft, EXPENSE: ArrowUpRight, TRANSFER: ArrowLeftRight,
  REFUND: RotateCcw, FEE: ReceiptText, ADJUSTMENT: SlidersHorizontal,
};

type Modal =
  | { view: "wallet" | "openings" | "categories" | "archive" | "reconcile" }
  | { view: "detail" | "reverse"; transaction: Transaction }
  | { view: "entry"; type?: TransactionType; transaction?: Transaction };

export function activityHref(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const query = params.toString();
  return query ? `/activity?${query}` : "/activity";
}

function FilterBar({ filters, wallets, categories, today }: {
  filters: Filters; wallets: Wallet[]; categories: Category[]; today: string;
}) {
  const [advanced, showAdvanced] = useState(false);
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 6);
  const ranges = [
    { label: "Semua tanggal" },
    { label: "Hari ini", from: today, to: today },
    { label: "7 hari terakhir", from: yesterday.toISOString().slice(0, 10), to: today },
  ];
  return (
    <div className="view">
      <form action="/activity" className="view">
        <div className="ledger-toolbar">
          <label className="ledger-search"><Search size={18} aria-hidden /><input name="search" type="search"
            aria-label="Cari transaksi" placeholder="Cari transaksi" maxLength={120} defaultValue={filters.search} /></label>
          <Button variant="outline" className="ledger-filter" aria-label="Filter transaksi" aria-expanded={advanced}
            onClick={() => showAdvanced(!advanced)}><SlidersHorizontal size={20} /></Button>
          <Button type="submit" variant="secondary">Cari</Button>
        </div>
        <div className={advanced ? "card ledger-filter-grid" : "hidden"}>
          <Field id="filter-from" label="Dari tanggal"><input className="field-control" type="date" id="filter-from" name="from" defaultValue={filters.from} /></Field>
          <Field id="filter-to" label="Sampai tanggal"><input className="field-control" type="date" id="filter-to" name="to" defaultValue={filters.to} /></Field>
          <Field id="filter-wallet" label="Dompet"><select className="field-control" id="filter-wallet" name="walletId" defaultValue={filters.walletId ?? ""}>
            <option value="">Semua dompet</option>{wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
          </select></Field>
          <Field id="filter-category" label="Kategori"><select className="field-control" id="filter-category" name="categoryId" defaultValue={filters.categoryId ?? ""}>
            <option value="">Semua kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select></Field>
          <Field id="filter-type" label="Jenis transaksi"><select className="field-control" id="filter-type" name="type" defaultValue={filters.type ?? ""}>
            <option value="">Semua jenis</option>{transactionTypes.map((type) => <option key={type} value={type}>{transactionLabel[type]}</option>)}
          </select></Field>
          <Field id="filter-sort" label="Urutan"><select className="field-control" id="filter-sort" name="sort" defaultValue={filters.sort ?? "new"}>
            <option value="new">Terbaru</option><option value="old">Terlama</option>
          </select></Field>
          <Button type="submit">Terapkan filter</Button>
          <Link href="/activity" className="button" data-variant="outline">Hapus filter</Link>
        </div>
      </form>
      <div className="ledger-chips" aria-label="Rentang transaksi">
        {ranges.map(({ label, from, to }) => <Link className="ledger-chip" key={label}
          aria-current={filters.from === from && filters.to === to ? "true" : undefined}
          href={activityHref({ ...filters, from, to, cursor: undefined })}>{label}</Link>)}
        {filters.walletId && <Link className="ledger-chip" href={activityHref({ ...filters, walletId: undefined, cursor: undefined })}>
          {wallets.find((wallet) => wallet.id === filters.walletId)?.name ?? "Dompet"} ×
        </Link>}
        {filters.categoryId && <Link className="ledger-chip" href={activityHref({ ...filters, categoryId: undefined, cursor: undefined })}>
          {categories.find((category) => category.id === filters.categoryId)?.name ?? "Kategori"} ×
        </Link>}
        {filters.type && <Link className="ledger-chip" href={activityHref({ ...filters, type: undefined, cursor: undefined })}>
          {transactionLabel[filters.type]} ×
        </Link>}
      </div>
    </div>
  );
}

function transactionSource(item: Transaction) {
  return [item.origin === "MANUAL" ? "Manual" : "Gmail", ...(item.providers.length && item.origin === "MANUAL" ? ["Gmail"] : []),
    ...item.providers.map(provider => providerName[provider])].join(" · ");
}

export function ActivityTabs({ tab }: { tab: "transactions" | "wallets" | "sync" }) {
  return <nav className="ledger-tabs" aria-label="Bagian aktivitas">
    <Link href="/activity" aria-current={tab === "transactions" ? "page" : undefined}>Transaksi</Link>
    <Link href="/activity?tab=wallets" aria-current={tab === "wallets" ? "page" : undefined}>Dompet</Link>
    <Link href="/activity?tab=sync" aria-current={tab === "sync" ? "page" : undefined}>Sinkronisasi</Link>
  </nav>;
}

function historyTitle(item: Transaction) {
  return item.description || (item.purpose === "OPENING" ? "Saldo awal" : transactionLabel[item.type]);
}

function History({ transactions, timeZone, locale, walletId, liability, open }: {
  transactions: Transaction[]; timeZone: string; locale: string; walletId?: string; liability?: boolean; open: (transaction: Transaction) => void;
}) {
  if (transactions.length === 0) return <EmptyState icon={List} title="Belum ada transaksi" description="Transaksi yang cocok akan tampil di sini." />;
  return <Card className="ledger-history">
    {transactions.map((item, index) => {
      const date = dateLabel(item.effectiveAt, timeZone, locale, false);
      const previous = transactions[index - 1];
      const showDate = !previous || dateLabel(previous.effectiveAt, timeZone, locale, false) !== date;
      const Icon = transactionIcon[item.type];
      const value = transactionAmount(item, walletId, liability);
      const tone = item.type === "TRANSFER" ? "neutral" : BigInt(value) < 0n ? "negative" : "positive";
      const route = item.toWalletName ? `${item.walletName} → ${item.toWalletName}` : item.walletName;
      return <div key={item.id}>
        {showDate && <p className="ledger-day">{date}</p>}
        <button type="button" className="row ledger-record" onClick={() => open(item)}>
          <span className="icon-well" data-tone={tone}><Icon size={18} aria-hidden /></span>
          <span className="row-copy"><b>{historyTitle(item)}</b>
            <small>{[item.categoryName, route].filter(Boolean).join(" · ")}</small></span>
          <span className="ledger-row-amount"><strong data-tone={tone}>{money(value, locale, item.type !== "TRANSFER" || !!walletId)}</strong>
            <small className="label">{item.reversesId ? "Pembalikan" : item.reversedById ? "Dibatalkan" : transactionSource(item)}</small></span>
        </button>
      </div>;
    })}
  </Card>;
}

function TransactionDetail({ transaction, locale, timeZone, onEdit, onReverse }: {
  transaction: Transaction; locale: string; timeZone: string; onEdit: () => void; onReverse: () => void;
}) {
  const Icon = transactionIcon[transaction.type];
  return <>
    <div className="ledger-sheet-body form-stack">
      <div className="ledger-detail-intro"><span className="icon-well"><Icon size={23} /></span>
        <h3>{historyTitle(transaction)}</h3>
        <p className="amount">{money(transactionAmount(transaction), locale, transaction.type !== "TRANSFER")}</p>
        <small className="ledger-chip">{transactionSource(transaction)}</small>
      </div>
      <dl className="ledger-values">
        <div><dt>Jenis</dt><dd>{transactionLabel[transaction.type]}</dd></div>
        <div><dt>Dompet</dt><dd>{transaction.walletName}</dd></div>
        {transaction.toWalletName && <div><dt>Tujuan</dt><dd>{transaction.toWalletName}</dd></div>}
        {transaction.categoryName && <div><dt>Kategori</dt><dd>{transaction.categoryName}</dd></div>}
        <div><dt>Waktu transaksi</dt><dd>{dateLabel(transaction.effectiveAt, timeZone, locale)}</dd></div>
        <div><dt>Dicatat</dt><dd>{dateLabel(transaction.recordedAt, timeZone, locale)}</dd></div>
        {transaction.activeFeeAmountIdr && <div><dt>Biaya terkait</dt><dd>{money(transaction.activeFeeAmountIdr, locale)}</dd></div>}
        {transaction.note && <div><dt>Catatan</dt><dd>{transaction.note}</dd></div>}
      </dl>
      {transaction.reversesId && <p className="form-note">Pencatatan pembalikan.</p>}
      {transaction.reversedById && <p className="form-note">{transaction.replacementId ? "Pencatatan lama sudah dikoreksi." : "Pencatatan ini sudah dibalik."}</p>}
      {transaction.replacesId && <p className="form-note">Pencatatan pengganti setelah koreksi.</p>}
      {transaction.purpose === "OPENING" && <p className="form-note">Koreksi saldo awal melalui penyesuaian saldo dompet.</p>}
      {transaction.feeForId && !transaction.canChange && <p className="form-note">Biaya ini dicatat terpisah. Kelola biaya dari transfer induk selama transfer masih aktif.</p>}
    </div>
    {transaction.canChange && <footer className="sheet-footer">
      <Button variant="outline" onClick={onEdit}><Pencil size={16} />Edit transaksi</Button>
      <Button variant="danger" onClick={onReverse}>Balikkan</Button>
    </footer>}
  </>;
}

function WalletOverview({ list, locale, create, transfer, openings }: {
  list: WalletList; locale: string; create: () => void; transfer: () => void; openings: () => void;
}) {
  return <div className="view">
    <section className="hero">
      <p className="label">Aset di dompet</p><p className="amount my-2">{money(list.totals.assetsIdr, locale)}</p>
      <p className="subtle">Kekayaan bersih {money(list.totals.netWorthIdr, locale)}</p>
      <div className="tile-grid">
        <div className="tile"><small>Dana belanja</small><strong>{money(list.totals.spendableIdr, locale)}</strong></div>
        <div className="tile"><small>Tabungan terlindungi</small><strong>{money(list.totals.protectedIdr, locale)}</strong></div>
      </div>
    </section>
    <div className="ledger-actions">
      <Button onClick={create}><Plus size={18} />Tambah dompet</Button>
      <Button variant="secondary" onClick={transfer} disabled={list.wallets.filter((item) => !item.archivedAt && item.type !== "LIABILITY").length < 2}>
        <ArrowLeftRight size={18} />Transfer
      </Button>
      {!list.openingConfirmedAt && <Button variant="outline" onClick={openings}>Atur saldo awal</Button>}
    </div>
    {list.wallets.length === 0 && <EmptyState icon={WalletIcon} title="Belum ada dompet" description="Tambahkan dompet untuk mulai mencatat transaksi." />}
    <div className="columns">
      {list.wallets.map((wallet) => {
        const Icon = walletIcon[wallet.type];
        return <Card key={wallet.id}><Link href={`/activity/wallets/${wallet.id}`} className="row">
          <span className="icon-well"><Icon size={18} aria-hidden /></span>
          <span className="row-copy"><b>{wallet.name}</b><small>{walletLabel[wallet.type]}
            {wallet.archivedAt ? " · Diarsipkan" : wallet.protected ? " · Terlindungi" : ""}</small></span>
          <span className="ledger-row-amount"><strong>{money(wallet.balanceIdr, locale)}</strong></span>
          <ChevronRight size={17} aria-hidden />
        </Link></Card>;
      })}
    </div>
  </div>;
}

export function ActivityPane({ tab, list, transactions, categories, filters, nextCursor, wallet, reconciliations = [], timeZone, locale, today, initialEntry }: {
  tab: "transactions" | "wallets"; list: WalletList; transactions: Transaction[]; categories: Category[];
  filters: Filters; nextCursor?: string; wallet?: Wallet; reconciliations?: Reconciliation[];
  timeZone: string; locale: string; today: string; initialEntry?: "add" | "transfer";
}) {
  const [modal, show] = useState<Modal | null>(() => initialEntry
    ? { view: "entry", type: initialEntry === "transfer" ? "TRANSFER" : "EXPENSE" } : null);
  const action = useLedgerAction();
  const feeId = useId();

  function open(next: Modal) {
    action.setError(undefined);
    show(next);
  }
  const close = () => show(null);
  const detail = (transaction: Transaction) => open({ view: "detail", transaction });
  const entry = (type?: TransactionType) => open({ view: "entry", type });

  return (
    <div className="view">
      {!wallet && <ActivityTabs tab={tab} />}
      <Feedback text={action.success} />

      {wallet ? <>
        <section className="hero">
          <p className="label">{walletLabel[wallet.type]}{wallet.archivedAt ? " · Diarsipkan" : wallet.protected ? " · Terlindungi" : ""}</p>
          <h2>{wallet.name}</h2><p className="amount my-2">{money(wallet.balanceIdr, locale)}</p>
          {wallet.allocatedIdr && wallet.allocatedIdr !== "0" && <p className="subtle">Dana tujuan {money(wallet.allocatedIdr, locale)}</p>}
          {wallet.protectedIdr && wallet.protectedIdr !== "0" && <p className="subtle">Terlindungi {money(wallet.protectedIdr, locale)} · Dana belanja {money(wallet.spendableIdr ?? "0", locale)}</p>}
          {wallet.openedAt && <p className="subtle">Saldo awal diamati {dateLabel(wallet.openedAt, timeZone, locale)}</p>}
        </section>
        {!wallet.archivedAt && <Card className="form-stack">
          <div className="ledger-actions">
            <Button onClick={() => entry("EXPENSE")}><Plus size={17} />Tambah transaksi</Button>
            {wallet.type !== "LIABILITY" && <Button variant="secondary" onClick={() => entry("TRANSFER")}><ArrowLeftRight size={17} />Transfer</Button>}
            <Button variant="secondary" onClick={() => entry("ADJUSTMENT")}>Sesuaikan saldo</Button>
            <Button variant="secondary" onClick={() => open({ view: "reconcile" })}><ClipboardCheck size={17} />Rekonsiliasi</Button>
            <Button variant="outline" onClick={() => open({ view: "wallet" })}>Edit dompet</Button>
            <Button variant="danger" disabled={wallet.balanceIdr !== "0"} onClick={() => open({ view: "archive" })}>Arsipkan</Button>
          </div>
          {wallet.balanceIdr !== "0" && <p className="label">Dompet harus bersaldo nol sebelum diarsipkan.</p>}
        </Card>}
        <h2>Riwayat transaksi</h2>
        <History transactions={transactions} open={detail} timeZone={timeZone} locale={locale} walletId={wallet.id} liability={wallet.type === "LIABILITY"} />
        {nextCursor && <Link className="button" href={activityHref({ walletId: wallet.id, cursor: nextCursor })}>Riwayat berikutnya</Link>}
        {reconciliations.length > 0 && <Card>
          <h2>Riwayat rekonsiliasi</h2>
          {reconciliations.map((row) => <div className="row" key={row.id}>
            <span className="icon-well"><Check size={17} /></span><span className="row-copy">
              <b>{dateLabel(row.observedAt, timeZone, locale)}</b>
              <small>Aktual {money(row.observedIdr, locale)} · Buku besar {money(row.expectedIdr, locale)}</small>
            </span><span className="ledger-row-amount"><strong>{money(row.discrepancyIdr, locale, true)}</strong>
              <small className="label">{row.adjustmentId ? "Penyesuaian tercatat" : "Pemeriksaan"}</small></span>
          </div>)}
        </Card>}
      </> : tab === "wallets" ? (
        <WalletOverview list={list} locale={locale} create={() => open({ view: "wallet" })}
          transfer={() => entry("TRANSFER")} openings={() => open({ view: "openings" })} />
      ) : <>
        <FilterBar filters={filters} wallets={list.wallets} categories={categories} today={today} />
        <Button variant="outline" className="justify-self-start" onClick={() => open({ view: "categories" })}><FolderOpen size={17} />Kelola kategori</Button>
        <History transactions={transactions} open={detail} timeZone={timeZone} locale={locale} walletId={filters.walletId}
          liability={list.wallets.some((item) => item.id === filters.walletId && item.type === "LIABILITY")} />
        {filters.cursor && <Link className="button" href={activityHref({ ...filters, cursor: undefined })}>Halaman pertama</Link>}
        {nextCursor && <Link className="button" href={activityHref({ ...filters, cursor: nextCursor })}>Riwayat berikutnya</Link>}
        {list.wallets.some((item) => !item.archivedAt)
          ? <Button className="ledger-fab" onClick={() => entry()}><Plus size={20} />Tambah transaksi</Button>
          : <Link className="button justify-self-start" data-variant="primary" href="/activity?tab=wallets">Siapkan dompet</Link>}
      </>}

      {modal?.view === "wallet" && <Sheet title={wallet ? "Edit dompet" : "Tambah dompet"} close={close}>
        <WalletForm wallet={wallet} timeZone={timeZone} action={action} close={close} />
      </Sheet>}
      {modal?.view === "openings" && <Sheet title="Saldo awal dompet" close={close}>
        <OpeningWalletsForm timeZone={timeZone} action={action} close={close} />
      </Sheet>}
      {modal?.view === "entry" && <Sheet title={modal.transaction ? "Koreksi transaksi" : modal.type === "ADJUSTMENT" ? "Sesuaikan saldo" : "Tambah transaksi"} close={close}>
        <TransactionForm wallets={list.wallets} categories={categories} original={modal.transaction} presetWallet={wallet?.id ?? filters.walletId}
          presetType={modal.type} timeZone={timeZone} action={action} close={close} />
      </Sheet>}
      {modal?.view === "categories" && <Sheet title="Kategori" close={close}>
        <CategoryForm categories={categories} action={action} close={close} />
      </Sheet>}
      {modal?.view === "reconcile" && wallet && <Sheet title="Rekonsiliasi dompet" close={close}>
        <ReconcileForm wallet={wallet} timeZone={timeZone} locale={locale} action={action} close={close} />
      </Sheet>}
      {modal?.view === "detail" && <Sheet title="Detail transaksi" close={close}>
        <TransactionDetail transaction={modal.transaction} locale={locale} timeZone={timeZone}
          onEdit={() => open({ view: "entry", transaction: modal.transaction })}
          onReverse={() => open({ view: "reverse", transaction: modal.transaction })} />
      </Sheet>}
      {modal?.view === "reverse" && <Sheet title="Balikkan transaksi?" compact close={close}>
        <form className="ledger-sheet-form" onSubmit={async (event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const feeDisposition = fieldText(new FormData(event.currentTarget), "feeDisposition");
          if (await action.run(`/api/transactions/${modal.transaction.id}/reversal`, "POST", { feeDisposition: feeDisposition || undefined })) {
            close();
            action.saved("Pembalikan transaksi tersimpan.");
          }
        }}>
          <div className="ledger-sheet-body form-stack">
            <p>Pembalikan berlaku pada tanggal transaksi asal. Riwayat pencatatan tetap terlihat.</p>
            {modal.transaction.activeFeeId && <Field id={feeId} label="Biaya transfer tercatat">
              <select className="field-control" id={feeId} name="feeDisposition" required defaultValue="">
                <option value="">Pilih tindakan</option><option value="retain">Pertahankan biaya</option><option value="reverse">Balikkan biaya</option>
              </select>
            </Field>}
            <Feedback text={action.error} error />
          </div>
          <FormFooter close={close} pending={action.pending} label="Balikkan transaksi" danger />
        </form>
      </Sheet>}
      {modal?.view === "archive" && wallet && <Sheet title="Arsipkan dompet?" compact close={close}>
        <form className="ledger-sheet-form" onSubmit={async (event) => {
          event.preventDefault();
          if (await action.run(`/api/wallets/${wallet.id}`, "PATCH", { archive: true })) {
            close();
            action.saved("Dompet diarsipkan.");
          }
        }}>
          <div className="ledger-sheet-body form-stack">
            <p>Dompet tidak dapat menerima transaksi baru. Riwayatnya tetap tersedia.</p>
            <Feedback text={action.error} error />
          </div>
          <FormFooter close={close} pending={action.pending} label="Arsipkan dompet" danger />
        </form>
      </Sheet>}
    </div>
  );
}
