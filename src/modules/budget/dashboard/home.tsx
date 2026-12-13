"use client";

import Link from "next/link";
import { ArrowLeftRight, CalendarDays, ChevronRight, Plus, ReceiptText, ShieldCheck, Wallet } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { dateLabel, money, transactionAmount, transactionLabel } from "@/modules/ledger/domain/presentation";
import { useFinancialSummary } from "../query";
import type { BudgetSummary } from "../summary";
import { MoneyChart } from "./chart";

export function HomeDashboard({ initial, timezone }: { initial: BudgetSummary; timezone: string }) {
  const { data, isError, isFetching } = useFinancialSummary(initial);
  const { totals, budget, recent, monthly, netWorthHistory } = data;
  const rp = (amount: string) => money(amount, "id-ID");
  const active = data.wallets.filter((wallet) => !wallet.archivedAt);
  const assetCount = active.filter((wallet) => wallet.type !== "LIABILITY").length;
  const quickActions = [
    { href: active.length ? "/activity?entry=add" : "/activity?tab=wallets", label: "Tambah transaksi", icon: Plus },
    { href: assetCount >= 2 ? "/activity?entry=transfer" : "/activity?tab=wallets", label: "Transfer", icon: ArrowLeftRight },
    { href: "/plan", label: "Kelola anggaran", icon: CalendarDays },
    { href: "/activity?tab=wallets", label: "Lihat dompet", icon: Wallet },
  ];
  return <div className="columns">
    {isError && <p role="alert" className="form-note form-error span">Ringkasan terakhir masih ditampilkan. Muat ulang untuk mencoba lagi.</p>}
    {isFetching && <span className="sr-only" role="status">Memperbarui ringkasan.</span>}
    <section className="hero" aria-labelledby="net-worth">
      <h2 className="label" id="net-worth">Total kekayaan bersih</h2>
      <p className="amount my-2">{rp(totals.netWorthIdr)}</p>
      <div className="tile-grid">
        <div className="tile"><small>Total aset</small><strong>{rp(totals.assetsIdr)}</strong></div>
        <div className="tile"><small>Total kewajiban</small><strong>{rp(totals.liabilitiesIdr)}</strong></div>
        <Link href="/activity?tab=wallets" className="tile"><small>Dana belanja</small><strong>{rp(totals.spendableIdr)}</strong></Link>
        <Link href="/activity?tab=wallets" className="tile"><small className="flex items-center gap-1"><ShieldCheck size={13} />Tabungan terlindungi</small><strong>{rp(totals.protectedIdr)}</strong></Link>
      </div>
    </section>

    <div className="view">
      <Link className="card allowance" href="/plan">
        <div><p className="label">Aman dibelanjakan hari ini</p>
          <p className="amount my-1">{budget ? rp(budget.todayRemainingIdr) : "—"}</p>
          <p className="subtle">{budget ? `Rekomendasi harian ${rp(budget.recommendedIdr)}` : "Buat anggaran untuk menghitung batas harian."}</p>
          {budget && <p className="label">Pemakaian anggaran · {budget.utilization}%</p>}
        </div>
        <span className="allowance-ring finance-payday">
          {data.daysUntilPayday ?? "—"}<small>hari ke gajian</small>
        </span>
      </Link>
      <div className="finance-quick">
        {quickActions.map(({ href, icon: Icon, label }) => <Link className="finance-quick-link" href={href} key={label}>
          <span className="icon-well"><Icon size={21} aria-hidden /></span>{label}</Link>)}
      </div>
    </div>

    <Card className="form-stack">
      <h3>Bulan ini · hingga {data.on}</h3>
      <div className="tile-grid">
        {[
          ["Pemasukan", rp(totals.incomeIdr)], ["Pengeluaran", rp(totals.expensesIdr)],
          ["Tabungan bersih", rp(data.savingsIdr)], ["Tingkat tabungan", data.savingRate === null ? "—" : data.savingRate + "%"],
          ["Arus kas bersih", rp(totals.netCashFlowIdr)], ["Saldo investasi", rp(data.investmentIdr)],
        ].map(([label, value]) => <div className="tile" key={label}><small>{label}</small><strong>{value}</strong></div>)}
      </div>
    </Card>

    <Card className="form-stack"><h3>Kesehatan keuangan</h3>
      {budget?.alerts.length ? budget.alerts.map((alert) => <Link href="/plan" key={alert.id}
        className={`form-note finance-alert ${alert.danger ? "form-error" : ""}`}>{alert.text}<ChevronRight size={16} /></Link>)
        : <p className="subtle">{budget ? "Tidak ada peringatan anggaran saat ini." : "Peringatan akan muncul setelah anggaran disetel."}</p>}
    </Card>

    <MoneyChart title="Pemasukan dan pengeluaran" rows={monthly} bars series={[
      { key: "incomeIdr", label: "Pemasukan", color: "var(--brand)" },
      { key: "expenseIdr", label: "Pengeluaran bersih", color: "var(--exp)" },
    ]} />
    <MoneyChart title="Riwayat arus kas" rows={monthly} series={[{ key: "cashFlowIdr", label: "Arus kas bersih", color: "var(--brand)" }]} />
    <MoneyChart title="Riwayat kekayaan bersih" rows={netWorthHistory} series={[{ key: "netWorthIdr", label: "Kekayaan bersih", color: "var(--brand)" }]} />
    <Card className="form-stack"><div className="card-heading"><h3>Distribusi dompet</h3><Link className="subtle" href="/activity?tab=wallets">Lihat dompet</Link></div>
      {active.length ? active.map((row) => <Link className="row" key={row.id} href={`/activity/wallets/${row.id}`}>
        <Wallet size={18} aria-hidden /><span className="row-copy"><b>{row.name}</b>
          <small>{row.type === "LIABILITY" ? "Kewajiban" : row.protected ? "Terlindungi" : row.type === "INVESTMENT" ? "Investasi" : "Dana belanja"}</small></span>
        <strong className="ledger-row-amount">{rp(row.balanceIdr)}</strong>
      </Link>) : <p className="subtle">Belum ada dompet.</p>}
    </Card>

    <Card className="span"><div className="card-heading"><h3>Transaksi terbaru</h3><Link href="/activity" className="button" data-variant="outline">Lihat semua transaksi</Link></div>
      {recent.length ? recent.map((row) => <Link className="row" key={row.id} href={`/activity?walletId=${row.walletId}`}>
        <span className="icon-well"><ReceiptText size={18} aria-hidden /></span><span className="row-copy">
          <b>{row.description || transactionLabel[row.type]}</b><small>{row.walletName} · {dateLabel(row.effectiveAt, timezone, data.locale)}</small>
        </span><strong className="ledger-row-amount">{rp(transactionAmount(row))}</strong>
      </Link>) : <p className="subtle">Belum ada transaksi.</p>}
    </Card>
    <p className="subtle span">Tujuan keuangan akan tersedia setelah fitur tujuan diaktifkan.</p>
  </div>;
}
