"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { financialQueryKey } from "@/components/financial-query";
import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Check, ChevronRight, History, Mail, RefreshCw, Settings2 } from "lucide-react";
import { Button, Card, EmptyState, Field } from "@/components/ui/primitives";
import { ActivityTabs } from "@/modules/ledger/activity/activity-pane";
import { Feedback, FormFooter, Sheet, fieldText, useLedgerAction } from "@/modules/ledger/activity/interaction";
import type { Category, Wallet } from "@/modules/ledger/domain/contracts";
import { dateLabel, money } from "@/modules/ledger/domain/presentation";
import { providerName, providers, type Health, type ReviewItem, type Run, syncConfig } from "../contracts";
import { ReviewSheet, reviewReasons } from "./review-sheet";

type Dialog = "config" | "disconnect" | ReviewItem | Run;
type SyncHealth = Health & { enabled: boolean; scheduled: boolean };
const oauthCopy: Record<string, string> = {
  connected: "Gmail berhasil dihubungkan.", invalid_state: "Sesi persetujuan kedaluwarsa. Mulai lagi dari Sinkronisasi.",
  consent_declined: "Persetujuan Gmail dibatalkan.", mailbox_changed: "Putuskan sambungan lama sebelum menghubungkan akun Google lain.",
  offline_access_required: "Google belum memberikan akses untuk sinkronisasi berkala. Hubungkan ulang dan setujui akses.",
  unavailable: "Sambungan belum dapat disimpan. Periksa konfigurasi Google dan coba lagi.",
};
const runLabels: Record<string, string> = {
  success: "Selesai", partial: "Akan dilanjutkan", failed: "Gagal", running: "Berjalan", expired: "Perlu dihubungkan ulang",
  interrupted: "Terhenti", superseded: "Digantikan",
};
const runReasons: Record<string, string> = {
  rate_limit: "Batas permintaan Google tercapai.", network: "Koneksi ke Google terputus.", timeout: "Batas waktu tercapai.",
  history_recovery: "Riwayat Gmail sedang dipulihkan.", history_catchup: "Perubahan baru sedang diperiksa.",
  page_reset: "Halaman Gmail dimuat ulang.", page_pending: "Masih ada halaman yang perlu dibaca.",
  lease_expired: "Percobaan sebelumnya berhenti sebelum selesai.", credential_unreadable: "Kunci kredensial perlu diperiksa.",
  reauthorize: "Persetujuan Gmail perlu diperbarui.", gmail_permission: "Akses Gmail tidak tersedia untuk akun ini.",
};
const syncCopy: Record<string, string> = {
  ...runLabels, active: "Sinkronisasi sedang berjalan.", throttled: "Tunggu hingga waktu percobaan berikutnya.",
  not_connected: "Hubungkan Gmail terlebih dahulu.", no_providers: "Aktifkan penyedia di pengaturan sinkronisasi.",
  expired: "Hubungkan ulang Gmail untuk melanjutkan.",
};

export function SyncPane({ initial, runs, queue, wallets, categories, timeZone, locale, oauth }: {
  initial: SyncHealth; runs: Run[]; queue: ReviewItem[]; wallets: Wallet[]; categories: Category[];
  timeZone: string; locale: string; oauth?: string;
}) {
  const [dialog, setDialog] = useState<Dialog>();
  const [extra, setExtra] = useState<ReviewItem[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [loading, setLoading] = useState(false);
  const action = useLedgerAction();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [polled, setPolled] = useState<{ initial: SyncHealth; value: SyncHealth }>();
  const health = polled?.initial === initial ? polled.value : initial;
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    const poll = () => {
      if (document.visibilityState !== "visible") return;
      void fetch("/api/gmail/status", { cache: "no-store" }).then(async response => {
        if (response.ok) {
          const { data } = await response.json() as { data: SyncHealth };
          setPolled({ initial, value: data });
          if (!data.running && interval) {
            clearInterval(interval);
            void queryClient.invalidateQueries({ queryKey: financialQueryKey });
            router.refresh();
          }
        }
      }).catch(() => undefined);
    };
    if (initial.running) interval = setInterval(poll, 3000);
    return () => { if (interval) clearInterval(interval); };
  }, [initial, queryClient, router]);

  const items = [...queue, ...extra.filter(item => !queue.some(base => base.id === item.id))];
  const last = items.at(-1);
  const canPage = Boolean(cursor ?? (queue.length === 25 && extra.length === 0 && last ? last.id : ""));
  const enabled = health.enabled;
  const connected = health.state === "connected";
  const date = (at: string | null) => at ? dateLabel(at, timeZone, locale) : "—";

  function close() {
    setDialog(undefined);
    action.setError(undefined);
  }
  async function connect() {
    const result = await action.run<{ url: string }>("/api/gmail/connect", "POST", {});
    if (result) window.location.assign(result.url);
  }
  async function sync() {
    const run = await action.run<{ outcome: string }>("/api/gmail/sync", "POST", { trigger: "manual" });
    if (run) action.saved(syncCopy[run.outcome] ?? "Status sinkronisasi diperbarui.");
  }
  async function disconnect() {
    const result = await action.run<{ manualRevocation: boolean }>("/api/gmail/connection", "DELETE");
    if (result) {
      close();
      action.saved(result.manualRevocation ? "Sambungan lokal terputus. Hapus akses Compound di akun Google Anda." : "Sambungan Gmail terputus.");
    }
  }
  async function moreReview() {
    if (!last || loading) return;
    setLoading(true);
    action.setError(undefined);
    try {
      const response = await fetch("/api/gmail/review?" + (cursor ?? new URLSearchParams({ before: last.createdAt, beforeId: last.id }).toString()),
        { cache: "no-store" });
      if (!response.ok) throw new Error();
      const result = await response.json() as { data: ReviewItem[]; nextCursor?: string };
      setExtra(current => [...current, ...result.data]);
      setCursor(result.nextCursor ?? "");
      if (!result.data.length) action.saved("Tidak ada tinjauan lain.");
    } catch {
      action.setError("Daftar tinjauan belum bisa dimuat.");
    } finally {
      setLoading(false);
    }
  }

  return <div className="view gmail-sync">
    <ActivityTabs tab="sync" />
    <Card className="view">
      <div className="row">
        <span className="icon-well"><Mail size={21} aria-hidden /></span>
        <div className="row-copy"><h2>{connected ? "Gmail terhubung" : health.state === "expired" ? "Akses Gmail kedaluwarsa" : "Sambungkan Gmail"}</h2>
          {health.email && <small>{health.email}</small>}</div>
      </div>
      {enabled ? <p className="subtle">Compound membaca email transaksi yang cocok dengan filter penyedia. <Link className="underline" href="/gmail/privacy">Penggunaan data Gmail</Link></p>
        : <p className="form-note">Akses Gmail menunggu konfigurasi. Pencatatan manual tetap tersedia.</p>}
      {health.gapFrom && <p className="form-note" role="status"><AlertTriangle size={16} aria-hidden />
        Riwayat sejak {date(health.gapFrom)} sedang diperiksa ulang.</p>}
      {health.phase === "backfill" && <p className="subtle">Impor awal sedang diproses.</p>}
      {health.failures > 0 && <p className="form-note" role="status">Percobaan terakhir gagal. Sinkronisasi menunggu jadwal coba ulang.</p>}
      {connected && <div className="tile-grid">
        <div className="tile"><small>Sinkronisasi terakhir</small><strong>{date(health.lastSuccessAt)}</strong></div>
        <div className="tile"><small>Jadwal berikutnya</small><strong>{health.scheduled ? date(health.nextDueAt) : "—"}</strong></div>
      </div>}
      <div className="ledger-actions">
        {!connected && health.state !== "disconnecting" && <Button disabled={!enabled || action.pending} onClick={() => void connect()}>
          <Mail size={17} aria-hidden />{health.state === "expired" ? "Hubungkan ulang" : "Hubungkan Gmail"}</Button>}
        {connected && <Button disabled={!enabled || action.pending || health.running} onClick={() => void sync()}>
          <RefreshCw size={17} aria-hidden />{health.running || action.pending ? "Menyinkronkan…" : "Sinkronkan sekarang"}</Button>}
        {connected && <Button variant="secondary" disabled={!enabled || action.pending} onClick={() => void connect()}>Hubungkan ulang</Button>}
        <Button variant="outline" onClick={() => setDialog("config")}><Settings2 size={17} aria-hidden />Pengaturan sinkronisasi</Button>
        {health.state !== "disconnected" && <Button variant="outline" disabled={action.pending}
          onClick={() => setDialog("disconnect")}>Putuskan Gmail</Button>}
      </div>
      <Feedback text={oauth === "connected" ? oauthCopy[oauth] : undefined} />
      <Feedback text={oauth && oauth !== "connected" && Object.hasOwn(oauthCopy, oauth) ? oauthCopy[oauth] : undefined} error />
      {!dialog && <Feedback text={action.error} error />}
      <Feedback text={action.success} />
    </Card>
    <div className="tile-grid">
      {([["Diimpor", health.counts.imported], ["Perlu ditinjau", health.counts.review], ["Duplikat atau terkait", health.counts.duplicates],
        ["Gagal dibaca", health.counts.parseFailures]] as const).map(([name, count]) => <div className="tile" key={name}><small>{name}</small><strong>{count}</strong></div>)}
    </div>
    <Card className="view"><h2>Penyedia</h2>
      {providers.map(provider => <div className="row" key={provider}><span className="row-copy">
        <b>{providerName[provider]}</b><small>{health.config.providers[provider]?.enabled ? "Filter aktif · perlu tinjauan" : "Filter nonaktif"}</small>
      </span><span className="ledger-chip">Format belum terverifikasi</span></div>)}
    </Card>
    {items.length ? <Card className="view" id="review" aria-label="Antrean tinjauan">
      <h2>Perlu ditinjau</h2>
      {items.map(item => <button className="row" key={item.id} onClick={() => setDialog(item)}>
        <span className="icon-well"><AlertTriangle size={18} aria-hidden /></span>
        <span className="row-copy"><b>{providerName[item.provider]}{item.details.amountIdr ? ` · ${money(item.details.amountIdr, locale)}` : ""}</b>
          <small>{reviewReasons[item.reason ?? ""] ?? "Perlu ditinjau"} · {date(item.details.receivedAt ?? item.createdAt)}</small></span>
        <ChevronRight size={18} aria-hidden />
      </button>)}
      {canPage && <Button variant="outline" disabled={loading} onClick={() => void moreReview()}>Muat tinjauan berikutnya</Button>}
    </Card> : <EmptyState icon={Check} title="Antrean tinjauan kosong" description="Email yang perlu diperiksa akan tampil di sini." />}
    {runs.length ? <Card className="view"><h2>Riwayat sinkronisasi</h2>
      {runs.map(run => <button className="row" key={run.id} onClick={() => setDialog(run)}>
        <span className="icon-well"><History size={18} aria-hidden /></span>
        <span className="row-copy"><b>{runLabels[run.outcome] ?? "Sinkronisasi"}</b>
          <small>{date(run.startedAt)} · {run.imported} diimpor</small></span>
        <ChevronRight size={18} aria-hidden />
      </button>)}
    </Card> : <EmptyState icon={History} title="Belum ada sinkronisasi" description="Percobaan sinkronisasi akan tampil di sini." />}
    {dialog === "config" && <ConfigSheet config={health.config} wallets={wallets} close={close} action={action} />}
    {dialog === "disconnect" && <Sheet title="Putuskan Gmail?" close={close} compact>
      <div className="ledger-sheet-body form-stack">
        <p>Sinkronisasi berhenti dan kredensial lokal dihapus. Transaksi dan tinjauan tersimpan.</p>
        <Feedback text={action.error} error />
        <div className="ledger-actions"><Button variant="outline" onClick={close}>Batal</Button>
          <Button variant="danger" disabled={action.pending} onClick={() => void disconnect()}>Putuskan sambungan</Button></div>
      </div>
    </Sheet>}
    {dialog && typeof dialog === "object" && ("provider" in dialog
      ? <ReviewSheet item={dialog} queue={items} timeZone={timeZone} locale={locale} wallets={wallets} categories={categories} action={action}
          close={close} resolved={() => setExtra(current => current.filter(item => item.id !== dialog.id))} />
      : <Sheet title="Rincian sinkronisasi" close={close} compact>
        <div className="ledger-sheet-body form-stack">
          <h3>{runLabels[dialog.outcome] ?? "Sinkronisasi"}</h3><p className="subtle">{date(dialog.startedAt)}</p>
          {dialog.reason && <p>{runReasons[dialog.reason] ?? "Periksa status sambungan dan coba lagi."}</p>}
          <p>{dialog.imported} diimpor · {dialog.duplicates} duplikat · {dialog.review} ditinjau · {dialog.parseFailures} gagal dibaca</p>
          {dialog.outcome === "failed" && <Button disabled={action.pending || !connected} onClick={() => { close(); void sync(); }}>Coba lagi</Button>}
        </div>
      </Sheet>)}
  </div>;
}

function ConfigSheet({ config, wallets, close, action }: {
  config: Health["config"]; wallets: Wallet[]; close: () => void; action: ReturnType<typeof useLedgerAction>;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const updated = syncConfig.safeParse({
      importStart: fieldText(fields, "importStart") || undefined, intervalMinutes: Number(fields.get("intervalMinutes")),
      matchMinutes: Number(fields.get("matchMinutes")),
      providers: Object.fromEntries(providers.map(provider => [provider, {
        enabled: fields.has(`${provider}-enabled`), sender: fieldText(fields, `${provider}-sender`) || undefined,
        subject: fieldText(fields, `${provider}-subject`) || undefined, walletId: fieldText(fields, `${provider}-wallet`) || undefined,
      }])),
    });
    if (!updated.success) { action.setError("Periksa tanggal, interval, dan filter penyedia."); return; }
    if (await action.run("/api/gmail/connection", "PATCH", updated.data)) {
      close();
      action.saved("Pengaturan sinkronisasi tersimpan.");
    }
  }

  return <Sheet title="Pengaturan sinkronisasi" close={close}>
    <form className="ledger-sheet-form" onSubmit={submit}>
      <div className="ledger-sheet-body form-stack">
        <Field id="importStart" label="Mulai impor" hint="Gunakan tanggal saldo awal yang sudah direkonsiliasi.">
          <input id="importStart" name="importStart" type="date" className="field-control" defaultValue={config.importStart} />
        </Field>
        <Field id="intervalMinutes" label="Jeda sinkronisasi terjadwal (menit)">
          <input id="intervalMinutes" name="intervalMinutes" type="number" min={5} max={1440} required className="field-control" defaultValue={config.intervalMinutes} />
        </Field>
        <Field id="matchMinutes" label="Jendela pencocokan transfer (menit)">
          <input id="matchMinutes" name="matchMinutes" type="number" min={1} max={1440} required className="field-control" defaultValue={config.matchMinutes} />
        </Field>
        {providers.map(provider => {
          const setup = config.providers[provider];
          return <fieldset key={provider} className="form-stack">
            <legend className="field-label">{providerName[provider]}</legend>
            <label className="row"><input type="checkbox" defaultChecked={setup?.enabled} name={`${provider}-enabled`} />Aktifkan filter email</label>
            <Field id={`${provider}-sender`} label="Alamat pengirim">
              <input id={`${provider}-sender`} name={`${provider}-sender`} type="email" maxLength={160} defaultValue={setup?.sender} className="field-control" />
            </Field>
            <Field id={`${provider}-subject`} label="Bagian subjek transaksi">
              <input id={`${provider}-subject`} name={`${provider}-subject`} maxLength={80} defaultValue={setup?.subject} className="field-control" />
            </Field>
            <Field id={`${provider}-wallet`} label="Dompet terhubung">
              <select id={`${provider}-wallet`} name={`${provider}-wallet`} className="field-control" defaultValue={setup?.walletId ?? ""}>
                <option value="">Pilih dompet</option>
                {wallets.filter(wallet => !wallet.archivedAt).map(wallet => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
              </select>
            </Field>
          </fieldset>;
        })}
        <Feedback text={action.error} error />
      </div>
      <FormFooter close={close} pending={action.pending} label="Simpan pengaturan" />
    </form>
  </Sheet>;
}
