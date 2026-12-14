"use client";

import { useId, useState, type FormEvent } from "react";
import { Field } from "@/components/ui/primitives";
import { ActionButton } from "@/components/ui/wallet-primitives";
import {
  isCashWallet,
  openingsDraft,
  reconciliationCommand,
  walletCreate,
  walletTypes,
  walletUpdate,
  type Reconciliation,
  type Wallet,
  type WalletType,
} from "../domain/contracts";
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
      setError("Choose a valid observation date and time.");
      return;
    }
    const draft = wallet
      ? walletUpdate.safeParse(common)
      : walletCreate.safeParse({
          ...common,
          type,
          opening: observedAt ? { amountIdr: fieldText(data, "opening"), observedAt } : undefined,
        });
    if (!draft.success) {
      setError(draft.error.issues[0]?.message ?? "Check the wallet details.");
      return;
    }
    if (await action.run(wallet ? `/api/wallets/${wallet.id}` : "/api/wallets", wallet ? "PATCH" : "POST", draft.data)) {
      close();
      action.saved(wallet ? "Wallet updated." : "Wallet created.");
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <Field id={`${id}-name`} label="Wallet name">
        <input id={`${id}-name`} className="b-input" name="name" maxLength={60} required defaultValue={wallet?.name} />
      </Field>
      {wallet ? (
        <p className="sub">{walletLabel[wallet.type]}</p>
      ) : (
        <Field id={`${id}-type`} label="Wallet type">
          <select id={`${id}-type`} className="b-input" value={type} onChange={(event) => setType(event.target.value as WalletType)}>
            {walletTypes.map((kind) => (
              <option key={kind} value={kind}>
                {walletLabel[kind]}
              </option>
            ))}
          </select>
        </Field>
      )}
      {isCashWallet(type) && (
        <label className="ledger-check">
          <input type="checkbox" name="protected" defaultChecked={wallet?.protected} />
          Protected savings wallet
        </label>
      )}
      {!wallet && (
        <label className="ledger-check">
          <input type="checkbox" checked={opening} onChange={(event) => setOpening(event.target.checked)} />
          Set confirmed opening balance
        </label>
      )}
      {opening && (
        <>
          <Field
            id={`${id}-amount`}
            label={type === "LIABILITY" ? "Opening liability balance" : "Opening balance"}
            hint="Enter 0 if you checked the wallet and its balance is zero."
          >
            <div className="money-box">
              <span className="label" aria-hidden="true">
                Rp
              </span>
              <input id={`${id}-amount`} name="opening" required maxLength={20} />
            </div>
          </Field>
          <Field id={`${id}-at`} label="Observed at" hint={timeZone}>
            <input id={`${id}-at`} name="observedAt" type="datetime-local" step="1" className="b-input" defaultValue={now} required />
          </Field>
        </>
      )}
      <Feedback text={error ?? action.error} error />
      <FormFooter close={close} pending={action.pending} label={wallet ? "Save changes" : "Create wallet"} />
    </form>
  );
}

const presets = [
  { name: "BCA", type: "BANK" },
  { name: "ShopeePay", type: "E_WALLET" },
  { name: "Cash", type: "CASH" },
] as const;

export function OpeningWalletsForm({ timeZone, action, close }: FormProps) {
  const id = useId();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [now] = useState(() => localInput(new Date(), timeZone));
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const openingWallets = presets
      .filter((preset) => chosen.has(preset.name))
      .map((preset) => ({
        ...preset,
        opening: {
          amountIdr: fieldText(data, preset.name),
          observedAt: localToInstant(fieldText(data, preset.name + "-time"), timeZone),
        },
      }));
    const draft = openingsDraft.safeParse({ openingWallets });
    if (!draft.success) {
      setError("Select at least one wallet and enter its observed balance and time.");
      return;
    }
    if (await action.run("/api/me/onboarding", "POST", draft.data)) {
      close();
      action.saved("Opening balances confirmed.");
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <p className="sub">
        Select wallets to add and enter the exact balance observed at each timestamp. You can add more wallets
        anytime.
      </p>
      {presets.map(({ name }) => (
        <div className="grid gap-2.5" key={name}>
          <label className="ledger-check">
            <input
              type="checkbox"
              checked={chosen.has(name)}
              onChange={(event) => {
                const next = new Set(chosen);
                if (event.target.checked) next.add(name);
                else next.delete(name);
                setChosen(next);
              }}
            />
            {name}
          </label>
          {chosen.has(name) && (
            <>
              <Field id={`${id}-${name}`} label={`${name} balance`}>
                <div className="money-box">
                  <span className="label" aria-hidden="true">
                    Rp
                  </span>
                  <input id={`${id}-${name}`} name={name} required maxLength={20} />
                </div>
              </Field>
              <Field id={`${id}-${name}-time`} label={`${name} observed at`} hint={timeZone}>
                <input
                  id={`${id}-${name}-time`}
                  name={name + "-time"}
                  type="datetime-local"
                  step="1"
                  className="b-input"
                  defaultValue={now}
                  required
                />
              </Field>
            </>
          )}
        </div>
      ))}
      <Feedback text={error ?? action.error} error />
      <FormFooter close={close} pending={action.pending} label="Confirm opening balances" />
    </form>
  );
}

export function ReconcileForm({ wallet, timeZone, close, action }: FormProps & { wallet: Wallet; locale: string }) {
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
        action.saved("Reconciliation adjustment posted.");
      }
      return;
    }
    const data = new FormData(event.currentTarget);
    const input = reconciliationCommand.safeParse({
      observedAt: localToInstant(fieldText(data, "observedAt"), timeZone),
      observedIdr: fieldText(data, "observedIdr"),
    });
    if (!input.success) {
      setError("Enter a valid counted balance and observation time.");
      return;
    }
    const comparison = await action.run<Reconciliation>(path, "POST", input.data);
    if (comparison) {
      setCurrent(comparison);
      action.saved("Balance check recorded.");
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <p className="sub">{wallet.name}</p>
      {current ? (
        <>
          <dl className="ledger-values">
            <div>
              <dt>Observed balance</dt>
              <dd className="num">{money(current.observedIdr, "en-GB")}</dd>
            </div>
            <div>
              <dt>Ledger balance</dt>
              <dd className="num">{money(current.expectedIdr, "en-GB")}</dd>
            </div>
            <div>
              <dt>Discrepancy</dt>
              <dd className="num">{money(current.discrepancyIdr, "en-GB", true)}</dd>
            </div>
          </dl>
          {current.discrepancyIdr === "0" ? (
            <p className="form-note">Balances match. This check has been recorded.</p>
          ) : (
            <p className="form-note">
              Confirm to post the discrepancy as a separate adjustment without altering prior postings.
            </p>
          )}
          <ActionButton
            variant="ghost"
            disabled={action.pending}
            onClick={() => {
              action.setError(undefined);
              setCurrent(undefined);
            }}
          >
            Check again
          </ActionButton>
        </>
      ) : (
        <>
          <Field id={`${id}-amount`} label="Counted balance">
            <div className="money-box">
              <span className="label" aria-hidden="true">
                Rp
              </span>
              <input id={`${id}-amount`} name="observedIdr" required maxLength={20} />
            </div>
          </Field>
          <Field id={`${id}-at`} label="Observed at" hint={timeZone}>
            <input id={`${id}-at`} name="observedAt" type="datetime-local" step="1" className="b-input" defaultValue={now} required />
          </Field>
        </>
      )}
      <Feedback text={error ?? action.error} error />
      {current?.discrepancyIdr === "0" ? (
        <ActionButton variant="primary" onClick={close}>
          Done
        </ActionButton>
      ) : (
        <FormFooter
          close={close}
          pending={action.pending}
          label={current ? "Post adjustment" : "Compare balance"}
        />
      )}
    </form>
  );
}
