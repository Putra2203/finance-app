"use client";

import { useState, type FormEvent } from "react";
import { Field } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ActionButton } from "@/components/ui/wallet-primitives";
import { Feedback, useLedgerAction } from "@/modules/ledger/activity/interaction";
import { TransactionForm } from "@/modules/ledger/activity/transaction-form";
import type { Category, Transaction, TransactionType, Wallet } from "@/modules/ledger/domain/contracts";
import { dateLabel, money } from "@/modules/ledger/domain/presentation";
import { providerName, type ReviewItem } from "../contracts";

export const reviewReasons: Record<string, string> = {
  unsupported_format: "Email format not yet supported",
  unverified_format: "Format not verified for auto-posting",
  parser_failure: "Email could not be parsed",
  wallet_mapping: "Wallet not mapped yet",
  unmatched_transfer: "Waiting for matching transfer leg",
  ambiguous_transfer: "Transfer match is ambiguous",
  uncertain_classification: "Transaction type needs confirmation",
  uncertain_fee: "Fee details need confirmation",
  uncertain_provenance: "Email sender provenance unverified",
  auto_post_disabled: "Auto-posting is paused",
  invalid_amount: "Invalid amount extracted",
  invalid_currency: "Currency not supported",
  message_unavailable: "Email message unavailable",
  provider_reference_conflict: "Provider reference has conflicting details",
  potential_duplicate: "Possible duplicate transaction",
  opening_cutoff: "Transaction occurred before wallet opening cutoff",
  ledger_validation: "Details did not pass ledger validation",
};

export function ReviewSheet({
  item,
  queue,
  wallets,
  categories,
  close,
  resolved,
  timeZone,
  action,
}: {
  item: ReviewItem;
  queue: ReviewItem[];
  wallets: Wallet[];
  categories: Category[];
  close: () => void;
  resolved: () => void;
  timeZone: string;
  locale: string;
  action: ReturnType<typeof useLedgerAction>;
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
  const counterpart = queue.find((source) => source.id === peer);
  const observedPeer = counterpart?.details;
  const suggested = {
    amountIdr: details.amountIdr ?? observedPeer?.amountIdr,
    feeIdr: details.feeIdr ?? observedPeer?.feeIdr,
    effectiveAt: details.effectiveAt ?? observedPeer?.effectiveAt,
    reportedLocalTime: details.reportedLocalTime,
    description: details.counterparty,
  };
  const type: TransactionType | undefined =
    peer || ["top_up", "internal_transfer"].includes(details.classification ?? "")
      ? "TRANSFER"
      : details.classification === "refund"
        ? "REFUND"
        : details.classification === "fee"
          ? "FEE"
          : ["merchant_payment", "wallet_payment"].includes(details.classification ?? "")
            ? "EXPENSE"
            : undefined;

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
      const eligible = body.data.filter(
        (transaction) => !transaction.reversesId && !transaction.reversedById && transaction.purpose === "ORDINARY",
      );
      setMatches((current) => (cursor ? [...current, ...eligible] : eligible));
      setNext(body.nextCursor);
    } catch {
      setLoadError("Could not load transactions. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <BottomSheet open title="Review Gmail import" busy={action.pending} onClose={close}>
      {step === "confirm" ? (
        <TransactionForm
          wallets={wallets}
          categories={categories}
          presetWallet={details.walletId}
          presetType={type}
          timeZone={timeZone}
          action={action}
          close={close}
          review={{ path, suggested, resolved, peerId: peer || undefined }}
        />
      ) : (
        <div className="grid gap-4">
          <dl className="grid text-[14px]">
            <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
              <dt className="text-[var(--mute)]">Provider</dt>
              <dd className="text-right font-medium">{providerName[item.provider]}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
              <dt className="text-[var(--mute)]">Status</dt>
              <dd className="text-right font-medium text-[var(--warn)]">
                {item.status === "retry"
                  ? "Queued for retry"
                  : reviewReasons[item.reason ?? ""] ?? "Needs review"}
              </dd>
            </div>
            {details.receivedAt && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Email received</dt>
                <dd className="text-right font-medium">{dateLabel(details.receivedAt, timeZone)} WIB</dd>
              </div>
            )}
            {details.effectiveAt && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Transaction time</dt>
                <dd className="text-right font-medium">{dateLabel(details.effectiveAt, timeZone)} WIB</dd>
              </div>
            )}
            {details.amountIdr && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Amount</dt>
                <dd className="num text-right font-semibold">{money(details.amountIdr, "en-GB")}</dd>
              </div>
            )}
            {details.reportedLocalTime && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Reported time</dt>
                <dd className="text-right font-medium">
                  {details.reportedLocalTime.replace("T", " ")} (unconfirmed zone)
                </dd>
              </div>
            )}
            {details.reportedTotalIdr && details.reportedTotalIdr !== details.amountIdr && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Reported total</dt>
                <dd className="num text-right font-medium">{money(details.reportedTotalIdr, "en-GB")}</dd>
              </div>
            )}
            {details.feeIdr && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Fee</dt>
                <dd className="num text-right font-medium">{money(details.feeIdr, "en-GB")}</dd>
              </div>
            )}
            {details.counterparty && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Counterparty</dt>
                <dd className="text-right font-medium">{details.counterparty}</dd>
              </div>
            )}
            {details.reference && (
              <div className="flex justify-between gap-4 border-t border-[var(--line)] py-2.5">
                <dt className="text-[var(--mute)]">Reference</dt>
                <dd className="mono text-right text-xs">{details.reference}</dd>
              </div>
            )}
          </dl>

          {step === "view" && (
            <>
              <Field
                id="gmail-peer"
                label="Transfer counterpart (optional)"
                hint="Select only if both emails refer to the same internal transfer."
              >
                <select
                  id="gmail-peer"
                  className="b-input"
                  value={peer}
                  onChange={(event) => setPeer(event.target.value)}
                >
                  <option value="">No counterpart</option>
                  {queue
                    .filter((other) => other.provider !== item.provider)
                    .map((other) => (
                      <option key={other.id} value={other.id}>
                        {providerName[other.provider]} ·{" "}
                        {other.details.amountIdr ? money(other.details.amountIdr, "en-GB") + " · " : ""}
                        {dateLabel(other.details.receivedAt ?? other.createdAt, timeZone)}
                      </option>
                    ))}
                </select>
              </Field>
              <div className="flex flex-wrap gap-2">
                <ActionButton variant="primary" onClick={() => setStep("confirm")}>
                  {peer ? "Review transfer" : "Review and confirm"}
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  onClick={() => {
                    setStep("link");
                    void findTransactions();
                  }}
                >
                  Link existing
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  disabled={action.pending || item.status === "retry"}
                  onClick={() => void resolve({ action: "retry" }, "Retry scheduled.")}
                >
                  Re-parse
                </ActionButton>
                <ActionButton variant="ghost" onClick={() => setStep("ignore")}>
                  Ignore
                </ActionButton>
                <ActionButton variant="danger" onClick={() => setStep("reject")}>
                  Reject
                </ActionButton>
              </div>
            </>
          )}

          {step === "link" && (
            <>
              <form
                className="flex gap-2"
                onSubmit={(event: FormEvent) => {
                  event.preventDefault();
                  setSelected("");
                  void findTransactions();
                }}
              >
                <input
                  className="b-input flex-1"
                  aria-label="Search posted transactions"
                  placeholder="Search posted transactions"
                  maxLength={120}
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <ActionButton type="submit" variant="secondary" disabled={loading}>
                  Search
                </ActionButton>
              </form>
              {loading && (
                <p className="sub" role="status">
                  Loading transactions…
                </p>
              )}
              <Feedback text={loadError} error />
              {!loading && !matches.length && <p className="sub">No matching transactions found.</p>}
              {matches.length > 0 && (
                <Field id="gmail-link" label="Matching transaction">
                  <select
                    id="gmail-link"
                    className="b-input"
                    value={selected}
                    onChange={(event) => setSelected(event.target.value)}
                  >
                    <option value="">Choose a transaction</option>
                    {matches.map((transaction) => (
                      <option key={transaction.id} value={transaction.id}>
                        {money(transaction.amountIdr, "en-GB")} · {transaction.description || transaction.walletName} ·{" "}
                        {dateLabel(transaction.effectiveAt, timeZone)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <div className="flex flex-wrap gap-2">
                {next && (
                  <ActionButton variant="ghost" disabled={loading} onClick={() => void findTransactions(next)}>
                    Load more
                  </ActionButton>
                )}
                <ActionButton
                  variant="primary"
                  pending={action.pending}
                  disabled={!selected}
                  onClick={() =>
                    void resolve(
                      { action: "link", transactionId: selected, peerId: peer || undefined },
                      "Email linked to existing transaction.",
                    )
                  }
                >
                  {action.pending ? "Posting…" : "Confirm link"}
                </ActionButton>
                <ActionButton variant="ghost" onClick={() => setStep("view")}>
                  Back
                </ActionButton>
              </div>
            </>
          )}

          {(step === "ignore" || step === "reject") && (
            <>
              <p className="form-note">
                {step === "ignore"
                  ? "Ignore this email? It will be removed from your review queue without affecting balances."
                  : "Reject this email as invalid? It will be removed from your review queue without affecting balances."}
              </p>
              <div className="flex gap-2">
                <ActionButton
                  variant="danger"
                  pending={action.pending}
                  onClick={() =>
                    void resolve(
                      { action: step, reason: step === "ignore" ? "irrelevant" : "invalid" },
                      step === "ignore" ? "Email ignored." : "Email rejected — not counted.",
                    )
                  }
                >
                  {action.pending
                    ? "Rejecting…"
                    : step === "ignore"
                      ? "Yes, ignore"
                      : "Yes, reject"}
                </ActionButton>
                <ActionButton variant="ghost" onClick={() => setStep("view")}>
                  Back
                </ActionButton>
              </div>
            </>
          )}

          <Feedback text={action.error} error />
        </div>
      )}
    </BottomSheet>
  );
}
