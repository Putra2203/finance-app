"use client";

import { useId, useState, type FormEvent } from "react";
import { Button, Field } from "@/components/ui/primitives";
import { isCashWallet, openingsDraft, reconciliationCommand, walletCreate, walletTypes, walletUpdate,
  type Reconciliation, type Wallet, type WalletType } from "../domain/contracts";
import { localInput, localToInstant, money, walletLabel } from "../domain/presentation";
import { Feedback, FormFooter, fieldText, type useLedgerAction } from "../activity/interaction";

type FormProps = { timeZone: string; action: ReturnType<typeof useLedgerAction>; close: () => void };

export function WalletForm({ timeZone, wallet, action, close }: FormProps & { wallet?: Wallet }) {
  const id = useId();
  const [type, setType] = useState<WalletType>(wallet?.type ?? "BANK");
  const [opening, setOpening] = useState(false);
  const [now] = useState(() => localInput(new Date(), timeZone));
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const common = { name: fieldText(data, "name"), protected: data.has("protected") };
    const observedAt = opening ? localToInstant(fieldText(data, "observedAt"), timeZone) : null;
    if (opening && !observedAt) {
      setError("Pilih waktu pengamatan yang valid.");
      return;
    }
    const draft = wallet
      ? walletUpdate.safeParse(common)
      : walletCreate.safeParse({ ...common, type, opening: observedAt ? { amountIdr: fieldText(data, "opening"), observedAt } : undefined });
    if (!draft.success) {
      setError(draft.error.issues[0]?.message ?? "Periksa isian dompet.");
      return;
    }
    if (await action.run(wallet ? `/api/wallets/${wallet.id}` : "/api/wallets", wallet ? "PATCH" : "POST", draft.data)) {
      close();
      action.saved(wallet ? "Dompet diperbarui." : "Dompet dibuat.");
    }
  }

  return <form className="ledger-sheet-form" onSubmit={submit}>
    <div className="ledger-sheet-body form-stack">
      <Field id={`${id}-name`} label="Nama dompet">
        <input id={`${id}-name`} className="field-control" name="name" maxLength={60} required defaultValue={wallet?.name} />
      </Field>
      {wallet ? <p className="subtle">{walletLabel[wallet.type]}</p> : (
        <Field id={`${id}-type`} label="Jenis dompet">
          <select id={`${id}-type`} className="field-control" value={type} onChange={(event) => setType(event.target.value as WalletType)}>
            {walletTypes.map((kind) => <option key={kind} value={kind}>{walletLabel[kind]}</option>)}
          </select>
        </Field>
      )}
      {isCashWallet(type) && <label className="ledger-check"><input type="checkbox" name="protected" defaultChecked={wallet?.protected} />Tabungan terlindungi</label>}
      {!wallet && <label className="ledger-check"><input type="checkbox" checked={opening} onChange={(event) => setOpening(event.target.checked)} />Tetapkan saldo awal</label>}
      {opening && <>
        <Field id={`${id}-amount`} label={type === "LIABILITY" ? "Saldo utang awal" : "Saldo awal"} hint="Masukkan 0 jika saldo sudah diperiksa dan kosong.">
          <div className="money-box"><span className="label" aria-hidden>Rp</span><input id={`${id}-amount`} name="opening" required maxLength={20} /></div>
        </Field>
        <Field id={`${id}-at`} label="Waktu pengamatan" hint={timeZone}>
          <input id={`${id}-at`} name="observedAt" type="datetime-local" step="1" className="field-control" defaultValue={now} required />
        </Field>
      </>}
      <Feedback text={error ?? action.error} error />
    </div>
    <FormFooter close={close} pending={action.pending} label={wallet ? "Simpan perubahan" : "Buat dompet"} />
  </form>;
}

const presets = [{ name: "BCA", type: "BANK" }, { name: "ShopeePay", type: "E_WALLET" }, { name: "Tunai", type: "CASH" }] as const;

export function OpeningWalletsForm({ timeZone, action, close }: FormProps) {
  const id = useId();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [now] = useState(() => localInput(new Date(), timeZone));
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const openingWallets = presets.filter((preset) => chosen.has(preset.name)).map((preset) => ({
      ...preset,
      opening: { amountIdr: fieldText(data, preset.name), observedAt: localToInstant(fieldText(data, preset.name + "-time"), timeZone) },
    }));
    const draft = openingsDraft.safeParse({ openingWallets });
    if (!draft.success) {
      setError("Pilih minimal satu dompet lalu isi saldo aktual dan waktu pengamatan masing-masing.");
      return;
    }
    if (await action.run("/api/me/onboarding", "POST", draft.data)) {
      close();
      action.saved("Saldo awal dompet dikonfirmasi.");
    }
  }

  return <form className="ledger-sheet-form" onSubmit={submit}>
    <div className="ledger-sheet-body form-stack">
      <p className="subtle">Pilih dompet yang ingin ditambahkan. Isi saldo yang Anda lihat pada waktu pengamatan masing-masing. Anda dapat menambahkan dompet lain nanti.</p>
      {presets.map(({ name }) => <div className="form-stack" key={name}>
        <label className="ledger-check"><input type="checkbox" checked={chosen.has(name)} onChange={(event) => {
          const next = new Set(chosen);
          if (event.target.checked) next.add(name); else next.delete(name);
          setChosen(next);
        }} />{name}</label>
        {chosen.has(name) && <>
          <Field id={`${id}-${name}`} label={`Saldo ${name}`}>
            <div className="money-box"><span className="label" aria-hidden>Rp</span><input id={`${id}-${name}`} name={name} required maxLength={20} /></div>
          </Field>
          <Field id={`${id}-${name}-time`} label={`Waktu pengamatan ${name}`} hint={timeZone}>
            <input id={`${id}-${name}-time`} name={name + "-time"} type="datetime-local" step="1" className="field-control" defaultValue={now} required />
          </Field>
        </>}
      </div>)}
      <Feedback text={error ?? action.error} error />
    </div>
    <FormFooter close={close} pending={action.pending} label="Konfirmasi saldo awal" />
  </form>;
}

export function ReconcileForm({ wallet, timeZone, locale, close, action }: FormProps & { wallet: Wallet; locale: string }) {
  const id = useId();
  const [current, setCurrent] = useState<Reconciliation>();
  const [error, setError] = useState<string>();
  const [now] = useState(() => localInput(new Date(), timeZone));
  const path = `/api/wallets/${wallet.id}/reconciliations`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    if (current) {
      if (await action.run(path, "POST", { observationId: current.id })) {
        close();
        action.saved("Penyesuaian rekonsiliasi tersimpan.");
      }
      return;
    }
    const data = new FormData(event.currentTarget);
    const input = reconciliationCommand.safeParse({
      observedAt: localToInstant(fieldText(data, "observedAt"), timeZone), observedIdr: fieldText(data, "observedIdr"),
    });
    if (!input.success) {
      setError("Masukkan saldo aktual dan waktu pengamatan yang valid.");
      return;
    }
    const comparison = await action.run<Reconciliation>(path, "POST", input.data);
    if (comparison) {
      setCurrent(comparison);
      action.saved("Hasil pemeriksaan tersimpan.");
    }
  }

  return <form className="ledger-sheet-form" onSubmit={submit}>
    <div className="ledger-sheet-body form-stack">
      <p className="subtle">{wallet.name}</p>
      {current ? <>
        <dl className="ledger-values">
          <div><dt>Saldo diamati</dt><dd>{money(current.observedIdr, locale)}</dd></div>
          <div><dt>Saldo buku besar</dt><dd>{money(current.expectedIdr, locale)}</dd></div>
          <div><dt>Selisih</dt><dd>{money(current.discrepancyIdr, locale, true)}</dd></div>
        </dl>
        {current.discrepancyIdr === "0"
          ? <p className="form-note">Saldo cocok. Pemeriksaan sudah tersimpan.</p>
          : <p className="form-note">Konfirmasi untuk mencatat selisih sebagai penyesuaian, tanpa mengubah catatan sebelumnya.</p>}
        <Button variant="outline" disabled={action.pending} onClick={() => { action.setError(undefined); setCurrent(undefined); }}>Periksa ulang</Button>
      </> : <>
        <Field id={`${id}-amount`} label="Saldo aktual">
          <div className="money-box"><span className="label" aria-hidden>Rp</span><input id={`${id}-amount`} name="observedIdr" required maxLength={20} /></div>
        </Field>
        <Field id={`${id}-at`} label="Waktu pengamatan" hint={timeZone}>
          <input id={`${id}-at`} name="observedAt" type="datetime-local" step="1" className="field-control" defaultValue={now} required />
        </Field>
      </>}
      <Feedback text={error ?? action.error} error />
    </div>
    {current?.discrepancyIdr === "0"
      ? <footer className="sheet-footer"><Button onClick={close}>Selesai</Button></footer>
      : <FormFooter close={close} pending={action.pending} label={current ? "Konfirmasi penyesuaian" : "Bandingkan saldo"} />}
  </form>;
}
