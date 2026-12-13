"use client";

import { useId, useState, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, Minus } from "lucide-react";
import { Field } from "@/components/ui/primitives";
import { type Category, type Transaction, type TransactionType, type Wallet, transactionCorrection, transactionCreate, transactionTypes } from "../domain/contracts";
import { localInput, localToInstant, transactionLabel } from "../domain/presentation";
import { Feedback, FormFooter, fieldText, type useLedgerAction } from "./interaction";

type ReviewDraft = {
  path: string;
  resolved: () => void;
  peerId?: string;
  suggested: { amountIdr?: string; feeIdr?: string; effectiveAt?: string; reportedLocalTime?: string; description?: string };
};

export function TransactionForm({ wallets, categories, original, presetWallet, presetType, timeZone, action, close, review }: {
  wallets: Wallet[]; categories: Category[]; original?: Transaction; presetWallet?: string;
  presetType?: TransactionType; review?: ReviewDraft; timeZone: string; action: ReturnType<typeof useLedgerAction>; close: () => void;
}) {
  const formId = useId();
  const [type, setType] = useState<TransactionType | "">(original?.type ?? presetType ?? (review ? "" : "EXPENSE"));
  const [source, setSource] = useState(original?.walletId ?? presetWallet ?? "");
  const [disposition, setDisposition] = useState("");
  const [effective] = useState(() => {
    const supplied = original?.effectiveAt ?? review?.suggested.effectiveAt;
    return supplied ? localInput(new Date(supplied), timeZone) : review ? "" : localInput(new Date(), timeZone);
  });
  const [fields, setFields] = useState<Record<string, string>>({});
  const activeWallets = wallets.filter((wallet) => !wallet.archivedAt);
  const eligibleWallets = activeWallets.filter((wallet) => !["TRANSFER", "INCOME"].includes(type) || wallet.type !== "LIABILITY");
  const validCategories = categories.filter((category) =>
    (!category.archivedAt || category.id === original?.categoryId)
    && category.kind === (type === "INCOME" ? "INCOME" : "EXPENSE"),
  );
  const withCategory = Boolean(type) && type !== "TRANSFER" && type !== "ADJUSTMENT";
  const showFee = type === "TRANSFER" && (!original?.activeFeeId || disposition === "replace");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFields({});
    action.setError(undefined);
    const data = new FormData(event.currentTarget);
    const edited = localToInstant(fieldText(data, "effectiveAt"), timeZone);
    const at = original && edited === localToInstant(effective, timeZone) ? original.effectiveAt : edited;
    if (!at) {
      setFields({ effectiveAt: "Pilih waktu yang valid dan tidak ambigu." });
      return;
    }

    const amountIdr = fieldText(data, "fee");
    const input = {
      transaction: {
        type, walletId: fieldText(data, "walletId"), effectiveAt: at, amountIdr: fieldText(data, "amountIdr"),
        toWalletId: fieldText(data, "toWalletId") || undefined,
        categoryId: fieldText(data, "categoryId") || undefined,
        description: fieldText(data, "description"),
        note: fieldText(data, "note"),
      },
      fee: amountIdr ? { amountIdr } : undefined,
      ...(original ? { feeDisposition: disposition || undefined } : {}),
    };
    const result = (original ? transactionCorrection : transactionCreate).safeParse(input);
    if (!result.success) {
      setFields(Object.fromEntries(result.error.issues.map((issue) => [issue.path[0] === "fee" ? "fee" : issue.path.at(-1) ?? "form", issue.message])));
      return;
    }
    if (review) {
      if (await action.run(review.path, "POST", { action: "confirm", bundle: result.data, peerId: review.peerId })) {
        review.resolved();
        close();
        action.saved("Transaksi Gmail dikonfirmasi.");
      }
      return;
    }
    if (await action.run(original ? `/api/transactions/${original.id}` : "/api/transactions",
      original ? "PATCH" : "POST", result.data)) {
      close();
      action.saved(original ? "Koreksi transaksi tersimpan." : "Transaksi tersimpan.");
    }
  }

  function field(name: string) {
    const id = `${formId}-${name}`;
    return { id, name, "aria-invalid": Boolean(fields[name]), "aria-describedby": fields[name] ? `${id}-error` : undefined };
  }

  return (
    <form className="ledger-sheet-form" onSubmit={submit}>
      <div className="ledger-sheet-body form-stack">
        <fieldset className="field"><legend className="field-label">Jenis transaksi</legend>
          <div className="ledger-types segment">
            {transactionTypes.filter(kind => !review || (review.peerId ? kind === "TRANSFER" : kind !== "ADJUSTMENT")).map((kind) => (
              <label key={kind}><input className="sr-only" name="type" type="radio" value={kind} checked={kind === type} required
                onChange={() => { setType(kind); setFields({}); }} /><span>{transactionLabel[kind]}</span></label>
            ))}
          </div>
        </fieldset>
        <Field id={field("amountIdr").id} label={type === "ADJUSTMENT" ? "Perubahan saldo (+/−)" : "Nominal"} error={fields.amountIdr}>
          <div className="money-box ledger-amount"><span className="label" aria-hidden>Rp</span>
            <input {...field("amountIdr")} defaultValue={original?.amountIdr ?? review?.suggested.amountIdr} inputMode={type === "ADJUSTMENT" ? "text" : "numeric"}
              maxLength={20} required />
          </div>
        </Field>
        <Field id={field("walletId").id} label={type === "TRANSFER" ? "Dompet asal" : "Dompet"} error={fields.walletId}>
          <select className="field-control" {...field("walletId")} required value={eligibleWallets.some(({ id }) => source === id) ? source : ""}
            onChange={(event) => setSource(event.target.value)}>
            <option value="">Pilih dompet</option>
            {eligibleWallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
          </select>
        </Field>
        {type === "TRANSFER" && <Field id={field("toWalletId").id} label="Dompet tujuan" error={fields.toWalletId}>
          <select className="field-control" {...field("toWalletId")} required defaultValue={original?.toWalletId ?? ""}>
            <option value="">Pilih dompet</option>
            {eligibleWallets.filter((wallet) => wallet.id !== source).map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
          </select>
        </Field>}
        {original?.activeFeeId && <Field id={field("feeDisposition").id} label="Biaya transfer tercatat" error={fields.feeDisposition}>
          <select className="field-control" {...field("feeDisposition")} required value={disposition} onChange={(event) => setDisposition(event.target.value)}>
            <option value="">Pilih tindakan</option><option value="retain">Pertahankan biaya</option><option value="reverse">Balikkan biaya</option>
            {type === "TRANSFER" && <option value="replace">Ganti biaya</option>}
          </select>
        </Field>}
        {showFee && <Field id={field("fee").id} label="Biaya transfer" hint="Dicatat sebagai pengeluaran terpisah." error={fields.fee}>
          <div className="money-box"><span className="label" aria-hidden>Rp</span>
            <input {...field("fee")} inputMode="numeric" defaultValue={review?.suggested.feeIdr} maxLength={19} required={disposition === "replace"} />
          </div>
        </Field>}
        {withCategory && <fieldset className="field" key={type}>
          <legend className="field-label">Kategori</legend>
          <div className="ledger-category-grid">
            <label><input className="sr-only" type="radio" name="categoryId" value=""
              defaultChecked={!validCategories.some(({ id }) => id === original?.categoryId)} />
              <span><Minus size={18} aria-hidden />Tanpa kategori</span></label>
            {validCategories.map((category) => {
              const Icon = category.kind === "INCOME" ? ArrowDownLeft : ArrowUpRight;
              return <label key={category.id}>
                <input className="sr-only" type="radio" name="categoryId" value={category.id}
                  defaultChecked={category.id === original?.categoryId} />
                <span><Icon size={18} aria-hidden />{category.name}</span>
              </label>;
            })}
          </div>
          {fields.categoryId && <small className="field-error">{fields.categoryId}</small>}
        </fieldset>}
        <Field id={field("description").id} label="Nama transaksi" error={fields.description}>
          <input className="field-control" {...field("description")} maxLength={100} defaultValue={original?.description ?? review?.suggested.description} />
        </Field>
        <Field id={field("effectiveAt").id} label="Tanggal dan waktu"
          hint={review?.suggested.reportedLocalTime ? `Email menampilkan ${review.suggested.reportedLocalTime.replace("T", " ")}. Pastikan waktunya, lalu isi dalam zona ${timeZone}.` : timeZone}
          error={fields.effectiveAt}>
          <input className="field-control" type="datetime-local" step="1" required {...field("effectiveAt")} defaultValue={effective} />
        </Field>
        <Field id={field("note").id} label="Catatan" error={fields.note}>
          <textarea className="field-control" {...field("note")} maxLength={500} defaultValue={original?.note} rows={2} />
        </Field>
        {original && <p className="form-note">Pencatatan lama dibalik pada tanggal asal dan perubahan tersimpan sebagai pencatatan baru.</p>}
        <Feedback text={action.error ?? fields.form ?? fields.type} error />
      </div>
      <FormFooter close={close} pending={action.pending} label={review ? "Konfirmasi dan catat" : original ? "Simpan koreksi" : "Simpan transaksi"} />
    </form>
  );
}
