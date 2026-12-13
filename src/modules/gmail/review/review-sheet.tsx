"use client";

import { useState, type FormEvent } from "react";
import { Button, Field } from "@/components/ui/primitives";
import { Feedback, Sheet, useLedgerAction } from "@/modules/ledger/activity/interaction";
import { TransactionForm } from "@/modules/ledger/activity/transaction-form";
import type { Category, Transaction, TransactionType, Wallet } from "@/modules/ledger/domain/contracts";
import { dateLabel, money } from "@/modules/ledger/domain/presentation";
import { providerName, type ReviewItem } from "../contracts";

export const reviewReasons: Record<string, string> = {
  unsupported_format: "Format email belum didukung", unverified_format: "Format belum terverifikasi",
  parser_failure: "Email tidak dapat dibaca", wallet_mapping: "Dompet belum dipetakan",
  unmatched_transfer: "Menunggu pasangan transfer", ambiguous_transfer: "Pasangan transfer belum pasti",
  uncertain_classification: "Jenis transaksi belum pasti", uncertain_fee: "Rincian biaya perlu dikonfirmasi", uncertain_provenance: "Asal email belum terverifikasi",
  invalid_amount: "Nominal tidak valid", invalid_currency: "Mata uang belum didukung", message_unavailable: "Email tidak tersedia",
  provider_reference_conflict: "Referensi penyedia memiliki data berbeda", potential_duplicate: "Kemungkinan transaksi ganda",
  opening_cutoff: "Transaksi sebelum saldo awal", ledger_validation: "Rincian tidak memenuhi aturan buku besar",
};

export function ReviewSheet({ item, queue, wallets, categories, close, resolved, timeZone, locale, action }: {
  item: ReviewItem; queue: ReviewItem[]; wallets: Wallet[]; categories: Category[]; close: () => void; resolved: () => void;
  timeZone: string; locale: string; action: ReturnType<typeof useLedgerAction>;
}) {
  const [step, setStep] = useState<"view" | "confirm" | "link" | "reject" | "ignore">("view");
  const [peer, setPeer] = useState("");
  const [matches, setMatches] = useState<Transaction[]>([]);
  const [next, setNext] = useState<string>();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string>();
  const details = item.details;
  const path = `/api/gmail/review/${item.id}/resolve`;
  const counterpart = queue.find(source => source.id === peer);
  const observedPeer = counterpart?.details;
  const suggested = { amountIdr: details.amountIdr ?? observedPeer?.amountIdr,
    feeIdr: details.feeIdr ?? observedPeer?.feeIdr,
    effectiveAt: details.effectiveAt ?? observedPeer?.effectiveAt, reportedLocalTime: details.reportedLocalTime,
    description: details.counterparty };
  const type: TransactionType | undefined = peer || ["top_up", "internal_transfer"].includes(details.classification ?? "") ? "TRANSFER"
    : details.classification === "refund" ? "REFUND" : details.classification === "fee" ? "FEE"
      : ["merchant_payment", "wallet_payment"].includes(details.classification ?? "") ? "EXPENSE" : undefined;

  async function resolve(payload: object, message: string) {
    if (await action.run(path, "POST", payload)) {
      resolved();
      close();
      action.saved(message);
    }
  }

  async function findTransactions(cursor?: string) {
    setLoading(true);
    setLoadError(undefined);
    try {
      const query = new URLSearchParams();
      if (search.trim()) query.set("search", search.trim());
      if (peer) query.set("type", "TRANSFER");
      if (cursor) query.set("cursor", cursor);
      const response = await fetch("/api/transactions?" + query, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const body: { data: Transaction[]; nextCursor?: string } = await response.json();
      const eligible = body.data.filter(transaction => !transaction.reversesId && !transaction.reversedById && transaction.purpose === "ORDINARY");
      setMatches(current => cursor ? [...current, ...eligible] : eligible);
      setNext(body.nextCursor);
    } catch {
      setLoadError("Riwayat belum bisa dimuat. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return <Sheet title="Tinjau transaksi Gmail" close={close}>
    {step === "confirm" ? <TransactionForm wallets={wallets} categories={categories} presetWallet={details.walletId}
      presetType={type} timeZone={timeZone} action={action} close={close} review={{ path, suggested, resolved, peerId: peer || undefined }} />
    : <div className="ledger-sheet-body form-stack">
      <dl className="ledger-values">
        <div><dt>Penyedia</dt><dd>{providerName[item.provider]}</dd></div>
        <div><dt>Status</dt><dd>{item.status === "retry" ? "Menunggu percobaan ulang" : reviewReasons[item.reason ?? ""] ?? "Perlu ditinjau"}</dd></div>
        {details.receivedAt && <div><dt>Email diterima</dt><dd>{dateLabel(details.receivedAt, timeZone, locale)}</dd></div>}
        {details.effectiveAt && <div><dt>Waktu transaksi</dt><dd>{dateLabel(details.effectiveAt, timeZone, locale)}</dd></div>}
        {details.amountIdr && <div><dt>Nominal</dt><dd>{money(details.amountIdr, locale)}</dd></div>}
        {details.reportedLocalTime && <div><dt>Waktu pada email</dt><dd>{details.reportedLocalTime.replace("T", " ")} (zona belum dikonfirmasi)</dd></div>}
        {details.reportedTotalIdr && details.reportedTotalIdr !== details.amountIdr &&
          <div><dt>Total pembayaran di email</dt><dd>{money(details.reportedTotalIdr, locale)}</dd></div>}
        {details.feeIdr && <div><dt>Biaya</dt><dd>{money(details.feeIdr, locale)}</dd></div>}
        {details.counterparty && <div><dt>Pihak lain</dt><dd>{details.counterparty}</dd></div>}
        {details.reference && <div><dt>Referensi</dt><dd>{details.reference}</dd></div>}
      </dl>
      {step === "view" && <>
        <Field id="gmail-peer" label="Pasangan transfer (opsional)" hint="Pilih hanya jika kedua email merujuk transfer yang sama.">
          <select id="gmail-peer" className="field-control" value={peer} onChange={event => setPeer(event.target.value)}>
            <option value="">Tidak ada pasangan</option>
            {queue.filter(other => other.provider !== item.provider).map(other => <option key={other.id} value={other.id}>
              {providerName[other.provider]} · {other.details.amountIdr ? money(other.details.amountIdr, locale) + " · " : ""}
              {dateLabel(other.details.receivedAt ?? other.createdAt, timeZone, locale)}
            </option>)}
          </select>
        </Field>
        <div className="ledger-actions">
          <Button onClick={() => setStep("confirm")}>{peer ? "Tinjau transfer" : "Isi dan konfirmasi"}</Button>
          <Button variant="secondary" onClick={() => { setStep("link"); void findTransactions(); }}>Kaitkan transaksi</Button>
          <Button variant="outline" disabled={action.pending || item.status === "retry"}
            onClick={() => void resolve({ action: "retry" }, "Percobaan ulang dijadwalkan.")}>Coba baca ulang</Button>
          <Button variant="outline" onClick={() => setStep("ignore")}>Abaikan</Button>
          <Button variant="danger" onClick={() => setStep("reject")}>Tolak</Button>
        </div>
      </>}
      {step === "link" && <>
        <form className="ledger-toolbar" onSubmit={(event: FormEvent) => {
          event.preventDefault(); setSelected(""); void findTransactions();
        }}>
          <input className="field-control" aria-label="Cari transaksi yang sudah tercatat" maxLength={120} type="search" value={search}
            onChange={event => setSearch(event.target.value)} />
          <Button type="submit" variant="secondary" disabled={loading}>Cari</Button>
        </form>
        {loading && <p role="status">Memuat transaksi…</p>}
        <Feedback text={loadError} error />
        {!loading && !matches.length && <p className="subtle">Tidak ada transaksi yang cocok.</p>}
        {matches.length > 0 && <Field id="gmail-link" label="Transaksi yang sama">
          <select id="gmail-link" className="field-control" value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="">Pilih transaksi</option>
            {matches.map(transaction => <option key={transaction.id} value={transaction.id}>
              {money(transaction.amountIdr, locale)} · {transaction.description || transaction.walletName} · {dateLabel(transaction.effectiveAt, timeZone, locale)}
            </option>)}
          </select>
        </Field>}
        <div className="ledger-actions">
          {next && <Button variant="outline" disabled={loading} onClick={() => void findTransactions(next)}>Muat lainnya</Button>}
          <Button disabled={!selected || action.pending}
            onClick={() => void resolve({ action: "link", transactionId: selected, peerId: peer || undefined }, "Email dikaitkan ke transaksi.")}>
            Konfirmasi kaitan
          </Button>
          <Button variant="outline" onClick={() => setStep("view")}>Kembali</Button>
        </div>
      </>}
      {(step === "ignore" || step === "reject") && <>
        <p className="form-note">{step === "ignore" ? "Abaikan email ini? Email akan dikeluarkan dari antrean."
          : "Tolak email ini karena rinciannya tidak valid? Email akan dikeluarkan dari antrean."}</p>
        <div className="ledger-actions">
          <Button variant="danger" disabled={action.pending} onClick={() => void resolve(
            { action: step, reason: step === "ignore" ? "irrelevant" : "invalid" }, "Tinjauan tersimpan.")}>
            {step === "ignore" ? "Ya, abaikan" : "Ya, tolak"}
          </Button>
          <Button variant="outline" onClick={() => setStep("view")}>Kembali</Button>
        </div>
      </>}
      <Feedback text={action.error} error />
    </div>}
  </Sheet>;
}
