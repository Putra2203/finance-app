"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, History, Plus, Settings2 } from "lucide-react";
import { Button, Card, Field } from "@/components/ui/primitives";
import { Feedback, FormFooter, Sheet, fieldText, useLedgerAction } from "@/modules/ledger/activity/interaction";
import { money, transactionLabel } from "@/modules/ledger/domain/presentation";
import { addDays } from "./math";
import { policyInput, reservationInput, reservationUpdate } from "./contracts";
import { useFinancialSummary } from "./query";
import type { BudgetSummary } from "./summary";
import { MoneyChart } from "./dashboard/chart";

type Budget = NonNullable<BudgetSummary["budget"]>;
type Reservation = Budget["reservations"][number];
type Action = ReturnType<typeof useLedgerAction>;
type Dialog = { type: "policy" | "reservation" | "history" } | { type: "payment" | "cancel"; row: Reservation };

function Progress({ utilization, label }: { utilization: string | null; label: string }) {
  const value = Number(utilization ?? "0");
  return <progress aria-label={label} className="finance-progress" value={Math.max(0, Math.min(value, 100))}
    max={100} data-over={value > 100}>{utilization}%</progress>;
}

function PolicyForm({ data, action, close }: { data: BudgetSummary; action: Action; close: () => void }) {
  const policy = data.budget?.policy;
  const [caps, setCaps] = useState(policy?.categories ?? []);
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = policyInput.safeParse({
      limitIdr: fieldText(form, "limitIdr"), cycle: fieldText(form, "cycle"), rollover: form.has("rollover"),
      monthlyThreshold: Number(fieldText(form, "monthlyThreshold")), categoryThreshold: Number(fieldText(form, "categoryThreshold")),
      dailyThreshold: Number(fieldText(form, "dailyThreshold")), minimumCashIdr: fieldText(form, "minimumCashIdr"), categories: caps,
    });
    if (!parsed.success) {
      setError("Periksa nominal dan ambang anggaran. Gunakan rupiah bulat dan ambang 1–100%.");
      return;
    }
    setError(undefined);
    if (await action.run(policy ? `/api/budgets/${policy.id}` : "/api/budgets", policy ? "PATCH" : "POST", parsed.data)) {
      action.saved("Anggaran tersimpan.");
      close();
    }
  }

  return <form className="ledger-sheet-form" onSubmit={save}>
    <div className="ledger-sheet-body form-stack">
      <Field id="budget-limit" label="Batas anggaran">
        <div className="money-box ledger-amount"><span aria-hidden>Rp</span>
          <input id="budget-limit" name="limitIdr" inputMode="numeric" required defaultValue={policy?.limitIdr ?? data.draftCapIdr} />
        </div>
      </Field>
      <Field id="budget-cycle" label="Siklus anggaran">
        <select className="field-control" id="budget-cycle" name="cycle" defaultValue={policy?.cycle ?? "calendar"}>
          <option value="calendar">Bulan kalender</option><option value="payday" disabled={data.payday === null}>Tanggal gajian</option>
        </select>
      </Field>
      <label className="ledger-check"><input type="checkbox" name="rollover" defaultChecked={policy?.rollover} />Bawa sisa positif dari satu periode sebelumnya</label>
      <div className="tile-grid">
        {[
          { key: "monthlyThreshold", label: "Ambang bulanan (%)", value: policy?.monthlyThreshold ?? 80 },
          { key: "categoryThreshold", label: "Ambang kategori (%)", value: policy?.categoryThreshold ?? 80 },
          { key: "dailyThreshold", label: "Ambang harian (%)", value: policy?.dailyThreshold ?? 100 },
          { key: "minimumCashIdr", label: "Peringatan dana rendah (Rp)", value: policy?.minimumCashIdr ?? "0" },
        ].map(({ key, label, value }) => <Field key={key} id={key} label={label}>
          <input id={key} name={key} className="field-control" inputMode="numeric" required defaultValue={value} />
        </Field>)}
      </div>
      <h3>Batas kategori</h3>
      {caps.map((row) => {
        const name = data.categories.find(({ id }) => id === row.categoryId)?.name ?? "Kategori";
        return <div className="ledger-toolbar items-end" key={row.categoryId}>
          <Field id={"cap-" + row.categoryId} label={name}><input className="field-control" id={"cap-" + row.categoryId}
            inputMode="numeric" required value={row.limitIdr}
            onChange={(event) => setCaps(caps.map((item) => item.categoryId === row.categoryId ? { ...item, limitIdr: event.target.value } : item))} /></Field>
          <Button variant="outline" aria-label={`Hapus batas ${name}`}
            onClick={() => setCaps(caps.filter((item) => item.categoryId !== row.categoryId))}>Hapus</Button>
        </div>;
      })}
      {data.categories.some(({ archivedAt }) => !archivedAt) ? <div className="ledger-toolbar items-end">
        <Field id="new-cap" label="Kategori baru">
          <select className="field-control" id="new-cap" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Pilih kategori</option>
            {data.categories.filter((row) => !row.archivedAt && !caps.some(({ categoryId }) => categoryId === row.id))
              .map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </Field>
        <Button variant="secondary" disabled={!category || caps.length >= 40} onClick={() => {
          const transport = data.categories.find(({ id }) => id === category)?.name === "Transportasi";
          setCaps([...caps, { categoryId: category, limitIdr: transport && data.draftTransportIdr !== "0" ? data.draftTransportIdr : "" }]);
          setCategory("");
        }}>Tambah batas</Button>
      </div> : <p className="subtle">Kategori dasar tersedia setelah anggaran pertama disimpan.</p>}
      <Feedback text={error ?? action.error} error />
    </div>
    <FormFooter close={close} pending={action.pending} label="Simpan anggaran" />
  </form>;
}

function ReservationForm({ data, budget, action, close }: { data: BudgetSummary; budget: Budget; action: Action; close: () => void }) {
  const [error, setError] = useState<string>();
  return <form className="ledger-sheet-form" onSubmit={async (event) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = reservationInput.safeParse({
      name: fieldText(values, "name"), amountIdr: fieldText(values, "amountIdr"), dueOn: fieldText(values, "dueOn"),
      budgetIncluded: values.has("budgetIncluded"),
    });
    if (!parsed.success) { setError("Isi nama, nominal rupiah bulat, dan tanggal jatuh tempo."); return; }
    setError(undefined);
    if (await action.run(`/api/budgets/${budget.id}/reservations`, "POST", parsed.data)) {
      action.saved("Reservasi tersimpan.");
      close();
    }
  }}>
    <div className="ledger-sheet-body form-stack">
      <Field id="reservation-name" label="Nama kewajiban"><input className="field-control" id="reservation-name" name="name" required maxLength={80} /></Field>
      <Field id="reservation-amount" label="Nominal (Rp)"><input className="field-control" id="reservation-amount" name="amountIdr" inputMode="numeric" required /></Field>
      <Field id="reservation-due" label="Jatuh tempo"><input className="field-control" id="reservation-due" name="dueOn" type="date" defaultValue={data.on} required /></Field>
      <label className="ledger-check"><input type="checkbox" name="budgetIncluded" defaultChecked />Termasuk dalam batas anggaran</label>
      <Feedback text={error ?? action.error} error />
    </div>
    <FormFooter close={close} pending={action.pending} label="Simpan reservasi" />
  </form>;
}

export function BudgetPage({ initial }: { initial: BudgetSummary }) {
  const { data, isError } = useFinancialSummary(initial);
  const { budget } = data;
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const action = useLedgerAction();
  const close = () => setDialog(null);
  function open(next: Dialog) {
    action.setError(undefined);
    setDialog(next);
  }
  const isCurrent = data.on === data.today;
  const rp = (amount: string) => money(amount, "id-ID");

  return <div className="view">
    <nav className="ledger-tabs" aria-label="Bagian rencana"><Link aria-current="page" href="/plan">Anggaran</Link></nav>
    {isError && <p role="alert" className="form-note form-error">Anggaran terakhir masih ditampilkan. Muat ulang untuk mencoba lagi.</p>}
    <Feedback text={action.success} />
    {!isCurrent && <Link href="/plan" className="button justify-self-start" data-variant="outline">Kembali ke periode berjalan</Link>}
    {budget ? <div className="columns">
      <Card className="form-stack">
        <div className="card-heading"><h2>Sisa anggaran</h2><span className="label">{budget.policy.cycle === "payday" ? "Siklus gajian" : "Bulan kalender"}</span></div>
        <p className="amount">{rp(budget.remainingBudgetIdr)}</p>
        <p className="subtle">{budget.start} – {addDays(budget.end, -1)} · {budget.daysLeft} hari tersisa pada tanggal ini</p>
        <p>Terpakai {rp(budget.spentIdr)} dari {rp(budget.limitIdr)} · {budget.utilization}%</p>
        <Progress utilization={budget.utilization} label="Pemakaian anggaran" />
        <div className="tile-grid">
          {[
            ["Dana belanja", data.totals.spendableIdr], ["Tabungan terlindungi", data.totals.protectedIdr],
            ["Rekomendasi harian", budget.recommendedIdr], ["Sisa hari ini", budget.todayRemainingIdr],
            ["Cadangan wajib dari kas", budget.reservedCashIdr], ["Cadangan dari anggaran", budget.reservedBudgetIdr],
            ["Dana setelah cadangan", budget.cashHeadroomIdr], ["Anggaran setelah cadangan", budget.budgetHeadroomIdr],
            ["Defisit kas", budget.cashDeficitIdr], ["Defisit anggaran", budget.budgetDeficitIdr],
          ].map(([label, amount]) => <div className="tile" key={label}><small>{label}</small><strong>{rp(amount)}</strong></div>)}
        </div>
        {BigInt(budget.carryIdr) > 0n && <p className="label">Sisa periode sebelumnya · {rp(budget.carryIdr)}</p>}
        <div className="ledger-actions">
          {isCurrent && <Button onClick={() => open({ type: "policy" })}><Settings2 size={18} />Edit anggaran</Button>}
          <Button variant="outline" onClick={() => open({ type: "history" })}><History size={18} />Riwayat periode</Button>
        </div>
      </Card>
      <div className="view">
        <MoneyChart title="Tren belanja harian" rows={budget.daily} series={[
          { label: "Belanja kumulatif", color: "var(--brand)", key: "cumulativeIdr" },
          { label: "Porsi merata", color: "var(--mute)", key: "paceIdr", dash: "4 3" },
        ]} />
        <MoneyChart title="Belanja mingguan" rows={budget.weekly} bars series={[{ label: "Pengeluaran bersih", color: "var(--brand)", key: "spentIdr" }]} />
      </div>
      <Card className="form-stack">
        <div className="card-heading"><h3>Anggaran kategori</h3>{isCurrent && <Button variant="outline" onClick={() => open({ type: "policy" })}>Kelola batas</Button>}</div>
        {budget.groups.filter((row) => row.limitIdr !== null || row.spentIdr !== "0").map((row) => <div className="finance-budget-row" key={row.id ?? "none"}>
          <b>{row.name}</b><p className="subtle">{rp(row.spentIdr)} {row.limitIdr ? `/ ${rp(row.limitIdr)} · ${row.utilization}%` : "· Tanpa batas kategori"}</p>
          {row.limitIdr && <Progress label={row.name} utilization={row.utilization} />}
        </div>)}
        {!budget.groups.some((row) => row.limitIdr !== null || row.spentIdr !== "0") && <p className="subtle">Belum ada belanja atau batas kategori.</p>}
      </Card>
      <MoneyChart title="Belanja per kategori" names bars rows={budget.groups.filter((row) => row.spentIdr !== "0")
        .map((row) => ({ day: row.name, spentIdr: row.spentIdr }))}
        series={[{ label: "Pengeluaran bersih", color: "var(--exp)", key: "spentIdr" }]} />
      <Card className="form-stack">
        <div className="card-heading"><h3>Cadangan pengeluaran wajib</h3>
          {isCurrent && <Button variant="outline" onClick={() => open({ type: "reservation" })}><Plus size={16} />Tambah</Button>}</div>
        {!budget.reservations.length && <p className="subtle">Belum ada cadangan.</p>}
        {budget.reservations.map((row) => <div key={row.id} className="finance-budget-row">
          <b>{row.name}</b><span className="subtle">{row.dueOn} · {row.budgetIncluded ? "Dalam anggaran" : "Di luar anggaran"}</span>
          <span>Sisa {rp(row.outstandingIdr)} dari {rp(row.amountIdr)}</span>
          {isCurrent && !row.matchedId && <div className="ledger-actions">
            <Button variant="secondary" onClick={() => open({ type: "payment", row })}>Kaitkan pengeluaran</Button>
            <Button variant="danger" onClick={() => open({ type: "cancel", row })}>Batalkan reservasi</Button>
          </div>}
        </div>)}
      </Card>
      <Card className="form-stack"><h3>Peringatan</h3>
        {budget.alerts.map((row) => <p key={row.id} className={`form-note ${row.danger ? "form-error" : ""}`}>{row.text}</p>)}
        {!budget.alerts.length && <p className="subtle">Tidak ada peringatan periode ini.</p>}
      </Card>
    </div> : <Card className="form-stack"><h2>Belum ada anggaran</h2>
      <p className="subtle">Atur batas belanja untuk melihat rekomendasi harian dan kemajuan anggaran.</p>
      {isCurrent && <Button className="justify-self-start" onClick={() => open({ type: "policy" })}>Buat anggaran</Button>}
    </Card>}
    <div className="ledger-actions">
      <Link href="/settings" className="button" data-variant="outline"><CalendarDays size={17} />Atur tanggal gajian</Link>
      <Link href="/activity?tab=wallets" className="button" data-variant="outline">Atur tabungan terlindungi</Link>
    </div>
    <p className="subtle">Perencana gajian, tagihan berulang, dan pemeriksaan keterjangkauan akan tersedia nanti.</p>

    {dialog?.type === "policy" && <Sheet title={budget ? "Edit anggaran" : "Buat anggaran"} close={close}><PolicyForm data={data} action={action} close={close} /></Sheet>}
    {dialog?.type === "reservation" && budget && <Sheet title="Tambah cadangan" close={close}><ReservationForm data={data} budget={budget} action={action} close={close} /></Sheet>}
    {dialog?.type === "history" && <Sheet title="Riwayat anggaran" close={close}>
      <div className="ledger-sheet-body form-stack">
        {data.previousPeriods.length ? data.previousPeriods.map((item) => <Link key={item.on} href={`/plan?on=${item.on}`} className="row" onClick={close}>
          <span className="row-copy"><b>{item.start} – {item.on}</b><small>{rp(item.spentIdr)} / {rp(item.limitIdr)}</small></span><ChevronRight size={16} />
        </Link>) : <p className="subtle">Belum ada periode anggaran terdahulu.</p>}
      </div>
    </Sheet>}
    {(dialog?.type === "payment" || dialog?.type === "cancel") && budget && <Sheet title={dialog.type === "payment" ? "Kaitkan pengeluaran" : "Batalkan cadangan?"} close={close}>
      <form className="ledger-sheet-form" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body = reservationUpdate.safeParse(dialog.type === "cancel" ? { cancel: true } : { paymentId: fieldText(form, "paymentId") });
        if (!body.success) return;
        if (await action.run(`/api/budgets/${budget.id}/reservations/${dialog.row.id}`, "PATCH", body.data)) {
          action.saved("Status reservasi diperbarui.");
          close();
        }
      }}>
        <div className="ledger-sheet-body form-stack">
          <p>{dialog.row.name}</p>
          {dialog.type === "payment" && <PaymentPicker recent={data.recent} />}
          <Feedback text={action.error} error />
        </div>
        <FormFooter close={close} pending={action.pending} label={dialog.type === "payment" ? "Kaitkan" : "Batalkan cadangan"} />
      </form>
    </Sheet>}
  </div>;
}

function PaymentPicker({ recent }: { recent: BudgetSummary["recent"] }) {
  const [rows, setRows] = useState(recent.filter((r) => r.type === "EXPENSE" && !r.reversedById && !r.reversesId));
  const [cursor, setCursor] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [end, setEnd] = useState(false);
  const [error, setError] = useState(false);
  async function more() {
    setLoading(true);
    setError(false);
    try {
      const query = new URLSearchParams({ type: "EXPENSE" });
      if (cursor) query.set("cursor", cursor);
      const response = await fetch("/api/transactions?" + query, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const body: { data: BudgetSummary["recent"]; nextCursor?: string } = await response.json();
      setRows([...new Map([...rows, ...body.data.filter((r) => !r.reversedById && !r.reversesId)].map((r) => [r.id, r])).values()]);
      setCursor(body.nextCursor);
      setEnd(!body.nextCursor);
    } catch { setError(true); } finally { setLoading(false); }
  }
  return <>
    <Field id="reservation-payment" label="Pengeluaran tercatat">
      <select id="reservation-payment" name="paymentId" className="field-control" required defaultValue="">
        <option value="">Pilih pengeluaran</option>
        {rows.map((row) => <option key={row.id} value={row.id}>{row.description || transactionLabel[row.type]} · {money(row.amountIdr, "id-ID")}</option>)}
      </select>
    </Field>
    {!end && <Button variant="outline" onClick={more} disabled={loading}>{loading ? "Memuat…" : "Muat pengeluaran lain"}</Button>}
    {error && <p className="form-note form-error" role="alert">Pengeluaran belum bisa dimuat.</p>}
  </>;
}
