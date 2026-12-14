"use client";

import { useId, useState, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, Minus } from "lucide-react";
import { Field } from "@/components/ui/primitives";
import {
  type Category,
  type Transaction,
  type TransactionType,
  type Wallet,
  transactionCorrection,
  transactionCreate,
  transactionTypes,
} from "../domain/contracts";
import { localInput, localToInstant, money, transactionLabel } from "../domain/presentation";
import { WalletCard } from "../wallets/wallet-card";
import { Feedback, FormFooter, fieldText, type useLedgerAction } from "./interaction";

type ReviewDraft = {
  path: string;
  resolved: () => void;
  peerId?: string;
  suggested: {
    amountIdr?: string;
    feeIdr?: string;
    effectiveAt?: string;
    reportedLocalTime?: string;
    description?: string;
  };
};

export function TransactionForm({
  wallets,
  categories,
  original,
  presetWallet,
  presetType,
  timeZone,
  action,
  close,
  review,
}: {
  wallets: Wallet[];
  categories: Category[];
  original?: Transaction;
  presetWallet?: string;
  presetType?: TransactionType;
  review?: ReviewDraft;
  timeZone: string;
  action: ReturnType<typeof useLedgerAction>;
  close: () => void;
}) {
  const formId = useId();
  const [type, setType] = useState<TransactionType | "">(
    original?.type ?? presetType ?? (review ? "" : "EXPENSE"),
  );
  const activeWallets = wallets.filter((wallet) => !wallet.archivedAt);
  const eligibleWallets = activeWallets.filter(
    (wallet) => !["TRANSFER", "INCOME"].includes(type) || wallet.type !== "LIABILITY",
  );
  const [source, setSource] = useState(
    original?.walletId ?? presetWallet ?? eligibleWallets[0]?.id ?? "",
  );
  const [dest, setDest] = useState(original?.toWalletId ?? "");
  const [disposition, setDisposition] = useState("");
  const [effective] = useState(() => {
    const supplied = original?.effectiveAt ?? review?.suggested.effectiveAt;
    return supplied ? localInput(new Date(supplied), timeZone) : review ? "" : localInput(new Date(), timeZone);
  });
  const [fields, setFields] = useState<Record<string, string>>({});

  const validCategories = categories.filter(
    (category) =>
      (!category.archivedAt || category.id === original?.categoryId) &&
      category.kind === (type === "INCOME" ? "INCOME" : "EXPENSE"),
  );
  const withCategory = Boolean(type) && type !== "TRANSFER" && type !== "ADJUSTMENT";
  const showFee = type === "TRANSFER" && (!original?.activeFeeId || disposition === "replace");
  const resolvedSource = eligibleWallets.some(({ id }) => source === id) ? source : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFields({});
    action.setError(undefined);
    const data = new FormData(event.currentTarget);
    const edited = localToInstant(fieldText(data, "effectiveAt"), timeZone);
    const at = original && edited === localToInstant(effective, timeZone) ? original.effectiveAt : edited;
    if (!at) {
      setFields({ effectiveAt: "Choose a valid, unambiguous local date and time." });
      return;
    }

    const amountIdr = fieldText(data, "fee");
    const input = {
      transaction: {
        type,
        walletId: fieldText(data, "walletId"),
        effectiveAt: at,
        amountIdr: fieldText(data, "amountIdr"),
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
      setFields(
        Object.fromEntries(
          result.error.issues.map((issue) => [
            issue.path[0] === "fee" ? "fee" : issue.path.at(-1) ?? "form",
            issue.message,
          ]),
        ),
      );
      return;
    }
    if (review) {
      if (await action.run(review.path, "POST", { action: "confirm", bundle: result.data, peerId: review.peerId })) {
        review.resolved();
        close();
        action.saved("Gmail transaction confirmed and posted.");
      }
      return;
    }
    if (
      await action.run(
        original ? `/api/transactions/${original.id}` : "/api/transactions",
        original ? "PATCH" : "POST",
        result.data,
      )
    ) {
      close();
      action.saved(original ? "Transaction correction saved." : "Transaction saved.");
    }
  }

  function field(name: string) {
    const id = `${formId}-${name}`;
    return {
      id,
      name,
      "aria-invalid": Boolean(fields[name]),
      "aria-describedby": fields[name] ? `${id}-error` : undefined,
    };
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <fieldset className="field">
        <legend className="field-label">Entry type</legend>
        <div className="ledger-types segment">
          {transactionTypes
            .filter((kind) => !review || (review.peerId ? kind === "TRANSFER" : kind !== "ADJUSTMENT"))
            .map((kind) => (
              <label key={kind}>
                <input
                  className="sr-only"
                  name="type"
                  type="radio"
                  value={kind}
                  checked={kind === type}
                  required
                  onChange={() => {
                    setType(kind);
                    setFields({});
                  }}
                />
                <span>{transactionLabel[kind]}</span>
              </label>
            ))}
        </div>
      </fieldset>

      <Field
        id={field("amountIdr").id}
        label={type === "ADJUSTMENT" ? "Balance adjustment (+ / −)" : "Amount"}
        error={fields.amountIdr}
      >
        <div className="flex h-[68px] items-center gap-2 rounded-[20px] bg-[#12100e] px-4 shadow-[inset_0_2px_6px_#000,0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_2px_6px_#000,0_0_0_2px_var(--lav)]">
          <span className="serif text-[26px] text-[var(--mute)]" aria-hidden="true">
            Rp
          </span>
          <input
            {...field("amountIdr")}
            className="serif num h-full min-w-0 flex-1 border-0 bg-transparent text-[36px] text-[var(--ink)] outline-none"
            defaultValue={original?.amountIdr ?? review?.suggested.amountIdr}
            inputMode={type === "ADJUSTMENT" ? "text" : "numeric"}
            placeholder="0"
            maxLength={20}
            required
          />
        </div>
      </Field>

      {/* Mini physical wallet picker + hidden/select binding for form submission */}
      <Field
        id={field("walletId").id}
        label={type === "TRANSFER" ? "From wallet" : "Wallet"}
        error={fields.walletId}
      >
        <input type="hidden" name="walletId" value={resolvedSource} />
        <div className="flex gap-2.5 overflow-x-auto pb-1" role="group" aria-label="Choose wallet">
          {eligibleWallets.map((w) => {
            const selected = resolvedSource === w.id;
            return (
              <button
                key={w.id}
                type="button"
                className={`grid w-[112px] flex-none gap-1 rounded-[14px] p-1.5 text-left transition ${
                  selected
                    ? "bg-[rgba(239,233,223,0.12)] shadow-[inset_0_0_0_2px_var(--pearl)]"
                    : "bg-[rgba(255,240,220,0.03)] shadow-[inset_0_0_0_1px_var(--line)]"
                }`}
                aria-pressed={selected}
                onClick={() => {
                  setSource(w.id);
                  if (dest === w.id) setDest("");
                }}
              >
                <WalletCard wallet={w} showBalance={false} sheen={false} />
                <b className="truncate text-xs font-semibold text-[var(--ink)]">{w.name}</b>
                <small className="num truncate text-[11px] text-[var(--mute)]">
                  {money(w.balanceIdr, "en-GB")}
                </small>
              </button>
            );
          })}
        </div>
      </Field>

      {type === "TRANSFER" && (
        <Field id={field("toWalletId").id} label="To wallet" error={fields.toWalletId}>
          <input type="hidden" name="toWalletId" value={dest} />
          <div className="flex gap-2.5 overflow-x-auto pb-1" role="group" aria-label="Choose destination wallet">
            {eligibleWallets
              .filter((w) => w.id !== resolvedSource)
              .map((w) => {
                const selected = dest === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    className={`grid w-[112px] flex-none gap-1 rounded-[14px] p-1.5 text-left transition ${
                      selected
                        ? "bg-[rgba(239,233,223,0.12)] shadow-[inset_0_0_0_2px_var(--pearl)]"
                        : "bg-[rgba(255,240,220,0.03)] shadow-[inset_0_0_0_1px_var(--line)]"
                    }`}
                    aria-pressed={selected}
                    onClick={() => setDest(w.id)}
                  >
                    <WalletCard wallet={w} showBalance={false} sheen={false} />
                    <b className="truncate text-xs font-semibold text-[var(--ink)]">{w.name}</b>
                    <small className="num truncate text-[11px] text-[var(--mute)]">
                      {money(w.balanceIdr, "en-GB")}
                    </small>
                  </button>
                );
              })}
          </div>
        </Field>
      )}

      {original?.activeFeeId && (
        <Field id={field("feeDisposition").id} label="Linked transfer fee" error={fields.feeDisposition}>
          <select
            className="b-input"
            {...field("feeDisposition")}
            required
            value={disposition}
            onChange={(event) => setDisposition(event.target.value)}
          >
            <option value="">Choose action</option>
            <option value="retain">Keep existing fee</option>
            <option value="reverse">Reverse fee</option>
            {type === "TRANSFER" && <option value="replace">Replace fee</option>}
          </select>
        </Field>
      )}

      {showFee && (
        <Field
          id={field("fee").id}
          label="Transfer fee (optional)"
          hint="Posted as a separate expense entry."
          error={fields.fee}
        >
          <div className="money-box">
            <span className="label" aria-hidden="true">
              Rp
            </span>
            <input
              {...field("fee")}
              inputMode="numeric"
              defaultValue={review?.suggested.feeIdr}
              maxLength={19}
              required={disposition === "replace"}
            />
          </div>
        </Field>
      )}

      {withCategory && (
        <fieldset className="field" key={type}>
          <legend className="field-label">Category</legend>
          <div className="ledger-category-grid">
            <label>
              <input
                className="sr-only"
                type="radio"
                name="categoryId"
                value=""
                defaultChecked={!validCategories.some(({ id }) => id === original?.categoryId)}
              />
              <span>
                <Minus size={18} aria-hidden="true" />
                Uncategorized
              </span>
            </label>
            {validCategories.map((category) => {
              const Icon = category.kind === "INCOME" ? ArrowDownLeft : ArrowUpRight;
              return (
                <label key={category.id}>
                  <input
                    className="sr-only"
                    type="radio"
                    name="categoryId"
                    value={category.id}
                    defaultChecked={category.id === original?.categoryId}
                  />
                  <span>
                    <Icon size={18} aria-hidden="true" />
                    {category.name}
                  </span>
                </label>
              );
            })}
          </div>
          {fields.categoryId && <small className="field-error">{fields.categoryId}</small>}
        </fieldset>
      )}

      <Field
        id={field("description").id}
        label={type === "INCOME" ? "Source" : "Merchant or description"}
        error={fields.description}
      >
        <input
          className="b-input"
          {...field("description")}
          maxLength={100}
          placeholder={type === "INCOME" ? "e.g. Salary, client" : "e.g. Coffee shop, groceries"}
          defaultValue={original?.description ?? review?.suggested.description}
        />
      </Field>

      <Field
        id={field("effectiveAt").id}
        label="Date and time"
        hint={
          review?.suggested.reportedLocalTime
            ? `Email reported ${review.suggested.reportedLocalTime.replace("T", " ")}. Verify and enter in ${timeZone}.`
            : timeZone
        }
        error={fields.effectiveAt}
      >
        <input
          className="b-input"
          type="datetime-local"
          step="1"
          required
          {...field("effectiveAt")}
          defaultValue={effective}
        />
      </Field>

      <Field id={field("note").id} label="Note (optional)" error={fields.note}>
        <textarea
          className="b-input h-auto py-3"
          {...field("note")}
          maxLength={500}
          defaultValue={original?.note}
          rows={2}
        />
      </Field>

      {original && (
        <p className="form-note">
          The original entry is reversed on its effective date and saved with your updated entry.
        </p>
      )}
      <Feedback text={action.error ?? fields.form ?? fields.type} error />
      <FormFooter
        close={close}
        pending={action.pending}
        label={review ? "Confirm and post" : original ? "Save correction" : "Save entry"}
      />
    </form>
  );
}
