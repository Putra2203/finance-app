"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import {
  ArrowLeftRight,
  Check,
  ClipboardCheck,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { Field } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ActionButton, Surface } from "@/components/ui/wallet-primitives";
import { AnimatedMoney } from "@/lib/motion/animated-money";
import { usePrivacy, useWalletDesk } from "@/components/shell/experience-context";
import {
  transactionTypes,
  type Category,
  type Filters,
  type Reconciliation,
  type Transaction,
  type TransactionType,
  type Wallet,
  type WalletList,
} from "../domain/contracts";
import { dateLabel, money, transactionAmount, transactionLabel } from "../domain/presentation";
import { OpeningWalletsForm, ReconcileForm, WalletForm } from "../wallets/wallet-forms";
import { WalletCard } from "../wallets/wallet-card";
import { ExpandedWalletCard } from "../wallets/expanded-wallet-card";
import { WalletStack } from "../wallets/wallet-stack";
import { walletRoleLabel } from "../wallets/wallet-variant";
import { CategoryForm } from "./category-form";
import { Feedback, FormFooter, fieldText, useLedgerAction } from "./interaction";
import { ReceiptStrip, transactionSourceText, transactionTitle } from "./receipt-strip";
import { TransactionForm } from "./transaction-form";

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

export function ActivityTabs({ tab }: { tab: "transactions" | "wallets" | "sync" }) {
  return (
    <nav className="b-seg" aria-label="Activity sections">
      <Link
        href="/activity"
        className="b-seg-btn"
        aria-pressed={tab === "transactions"}
        aria-current={tab === "transactions" ? "page" : undefined}
      >
        Transactions
      </Link>
      <Link
        href="/activity?tab=wallets"
        className="b-seg-btn"
        aria-pressed={tab === "wallets"}
        aria-current={tab === "wallets" ? "page" : undefined}
      >
        Wallets
      </Link>
      <Link
        href="/activity?tab=sync"
        className="b-seg-btn"
        aria-pressed={tab === "sync"}
        aria-current={tab === "sync" ? "page" : undefined}
      >
        Gmail Sync
      </Link>
    </nav>
  );
}

function FilterBar({
  filters,
  wallets,
  categories,
  today,
}: {
  filters: Filters;
  wallets: Wallet[];
  categories: Category[];
  today: string;
}) {
  const [advanced, showAdvanced] = useState(false);
  const yesterday = new Date(`${today || "2026-12-14"}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 6);
  const ranges = [
    { label: "All dates" },
    ...(today ? [{ label: "Today", from: today, to: today }] : []),
    ...(today ? [{ label: "Last 7 days", from: yesterday.toISOString().slice(0, 10), to: today }] : []),
  ];

  const typeFilters: readonly { value?: TransactionType; label: string }[] = [
    { label: "All" },
    { value: "INCOME", label: "Income" },
    { value: "EXPENSE", label: "Expense" },
    { value: "TRANSFER", label: "Transfer" },
  ];

  return (
    <div className="grid gap-3">
      <form action="/activity" className="grid gap-3">
        <div className="flex items-center gap-2">
          <label className="ledger-search">
            <Search size={17} aria-hidden="true" />
            <input
              name="search"
              type="search"
              aria-label="Search transactions"
              placeholder="Search merchant, note, or description"
              maxLength={120}
              defaultValue={filters.search}
            />
          </label>
          <button
            type="button"
            className="b-rnd"
            aria-label="More filters"
            aria-expanded={advanced}
            onClick={() => showAdvanced(!advanced)}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
          </button>
          <ActionButton type="submit" variant="secondary">
            Search
          </ActionButton>
        </div>

        <div className={advanced ? "b-card-s grid grid-cols-1 gap-3 sm:grid-cols-2" : "hidden"}>
          <Field id="filter-from" label="From date">
            <input className="b-input" type="date" id="filter-from" name="from" defaultValue={filters.from} />
          </Field>
          <Field id="filter-to" label="To date">
            <input className="b-input" type="date" id="filter-to" name="to" defaultValue={filters.to} />
          </Field>
          <Field id="filter-wallet" label="Wallet">
            <select className="b-input" id="filter-wallet" name="walletId" defaultValue={filters.walletId ?? ""}>
              <option value="">All wallets</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="filter-category" label="Category">
            <select className="b-input" id="filter-category" name="categoryId" defaultValue={filters.categoryId ?? ""}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="filter-type" label="Type">
            <select className="b-input" id="filter-type" name="type" defaultValue={filters.type ?? ""}>
              <option value="">All types</option>
              {transactionTypes.map((t) => (
                <option key={t} value={t}>
                  {transactionLabel[t]}
                </option>
              ))}
            </select>
          </Field>
          <Field id="filter-sort" label="Sort order">
            <select className="b-input" id="filter-sort" name="sort" defaultValue={filters.sort ?? "new"}>
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
            </select>
          </Field>
          <ActionButton type="submit" variant="primary">
            Apply filters
          </ActionButton>
          <Link href="/activity" className="b-btn" data-variant="ghost">
            Clear filters
          </Link>
        </div>
      </form>

      <div className="ledger-chips" aria-label="Quick transaction filters">
        {typeFilters.map(({ value, label }) => {
          const active = (filters.type ?? undefined) === value;
          return (
            <Link
              key={label}
              href={activityHref({ ...filters, type: value, cursor: undefined })}
              className="ledger-chip"
              aria-current={active ? "true" : undefined}
            >
              {label}
            </Link>
          );
        })}
        {ranges.map(({ label, from, to }) => (
          <Link
            key={label}
            href={activityHref({ ...filters, from, to, cursor: undefined })}
            className="ledger-chip"
            aria-current={filters.from === from && filters.to === to ? "true" : undefined}
          >
            {label}
          </Link>
        ))}
        {filters.walletId && (
          <Link
            className="ledger-chip"
            href={activityHref({ ...filters, walletId: undefined, cursor: undefined })}
          >
            {wallets.find((w) => w.id === filters.walletId)?.name ?? "Wallet"} ×
          </Link>
        )}
        {filters.categoryId && (
          <Link
            className="ledger-chip"
            href={activityHref({ ...filters, categoryId: undefined, cursor: undefined })}
          >
            {categories.find((c) => c.id === filters.categoryId)?.name ?? "Category"} ×
          </Link>
        )}
      </div>
    </div>
  );
}

function TransactionDetailBody({
  transaction,
  timeZone,
  masked,
  onEdit,
  onReverse,
}: {
  transaction: Transaction;
  timeZone: string;
  masked: boolean;
  onEdit: () => void;
  onReverse: () => void;
}) {
  const signedVal = transactionAmount(transaction);
  const isPositive = transaction.type !== "TRANSFER" && BigInt(signedVal) > 0n;

  return (
    <div className="grid gap-4">
      <div className="py-1 text-center">
        <p className={`num text-[34px] font-semibold leading-tight ${isPositive ? "pos" : "text-[var(--ink)]"}`}>
          {masked ? "Rp••••••" : money(signedVal, "en-GB", transaction.type !== "TRANSFER")}
        </p>
        <p className="serif mt-1 text-[26px] leading-tight text-[var(--ink)]">
          {transactionTitle(transaction)}
        </p>
      </div>

      <dl className="grid text-[14.5px]">
        <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
          <dt className="text-[var(--mute)]">Type</dt>
          <dd className="text-right font-medium">{transactionLabel[transaction.type]}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
          <dt className="text-[var(--mute)]">Wallet</dt>
          <dd className="text-right font-medium">{transaction.walletName}</dd>
        </div>
        {transaction.toWalletName && (
          <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
            <dt className="text-[var(--mute)]">Destination</dt>
            <dd className="text-right font-medium">{transaction.toWalletName}</dd>
          </div>
        )}
        {transaction.categoryName && (
          <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
            <dt className="text-[var(--mute)]">Category</dt>
            <dd className="text-right font-medium">{transaction.categoryName}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
          <dt className="text-[var(--mute)]">Source</dt>
          <dd className="text-right font-medium">{transactionSourceText(transaction)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
          <dt className="text-[var(--mute)]">When</dt>
          <dd className="text-right font-medium">{dateLabel(transaction.effectiveAt, timeZone)} WIB</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
          <dt className="text-[var(--mute)]">Recorded</dt>
          <dd className="text-right font-medium">{dateLabel(transaction.recordedAt, timeZone)} WIB</dd>
        </div>
        {transaction.activeFeeAmountIdr && (
          <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
            <dt className="text-[var(--mute)]">Linked fee</dt>
            <dd className="num text-right font-medium">
              {masked ? "Rp••••" : money(transaction.activeFeeAmountIdr, "en-GB")}
            </dd>
          </div>
        )}
        {transaction.note && (
          <div className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
            <dt className="text-[var(--mute)]">Note</dt>
            <dd className="text-right font-medium">{transaction.note}</dd>
          </div>
        )}
      </dl>

      {transaction.reversesId && <p className="form-note">Reversal entry preserving ledger history.</p>}
      {transaction.reversedById && (
        <p className="form-note">
          {transaction.replacementId
            ? "Original entry was replaced by a correction."
            : "This transaction has been reversed."}
        </p>
      )}
      {transaction.replacesId && <p className="form-note">Replacement entry after correction.</p>}
      {transaction.purpose === "OPENING" && (
        <p className="form-note">Adjust opening balances through wallet balance adjustment.</p>
      )}
      {transaction.feeForId && !transaction.canChange && (
        <p className="form-note">
          This fee was posted separately. Manage it from the parent transfer while the transfer is active.
        </p>
      )}

      {transaction.canChange && (
        <div className="flex gap-2.5 pt-2">
          <ActionButton variant="secondary" className="flex-1" onClick={onEdit}>
            <Pencil size={15} aria-hidden="true" />
            Edit entry
          </ActionButton>
          <ActionButton variant="danger" className="flex-1" onClick={onReverse}>
            Reverse
          </ActionButton>
        </div>
      )}
    </div>
  );
}

function WalletOverview({
  list,
  masked,
  create,
  transfer,
  openings,
}: {
  list: WalletList;
  masked: boolean;
  create: () => void;
  transfer: () => void;
  openings: () => void;
}) {
  const router = useRouter();
  const { activeWalletId, setActiveWalletId } = useWalletDesk();
  const activeCount = list.wallets.filter((w) => !w.archivedAt && w.type !== "LIABILITY").length;

  return (
    <div className="grid gap-4">
      <Surface className="grid gap-3">
        <div>
          <p className="eyebrow">Total wallet assets</p>
          <p className="serif mt-1 text-[42px] leading-none text-[var(--ink)]">
            <AnimatedMoney valueIdr={list.totals.assetsIdr} masked={masked} />
          </p>
          <p className="sub mt-1">
            Net worth <AnimatedMoney valueIdr={list.totals.netWorthIdr} masked={masked} />
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[rgba(255,240,220,0.05)] p-3 shadow-[inset_0_0_0_1px_var(--line)]">
            <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Spendable</dt>
            <dd className="mt-1 text-base font-semibold">
              <AnimatedMoney valueIdr={list.totals.spendableIdr} masked={masked} />
            </dd>
          </div>
          <div className="rounded-2xl bg-[rgba(255,240,220,0.05)] p-3 shadow-[inset_0_0_0_1px_var(--line)]">
            <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Protected savings</dt>
            <dd className="mt-1 text-base font-semibold">
              <AnimatedMoney valueIdr={list.totals.protectedIdr} masked={masked} />
            </dd>
          </div>
        </dl>
      </Surface>

      {/* Interactive physical felt-pocket card stack (visible on mobile; desktop also has persistent desk pane) */}
      <div className="md:hidden">
        <WalletStack
          wallets={list.wallets}
          activeWalletId={activeWalletId}
          masked={masked}
          onSelectWallet={(id) => setActiveWalletId(id)}
          onOpenWallet={(w) => {
            setActiveWalletId(w.id);
            router.push(`/activity/wallets/${w.id}`);
          }}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <ActionButton variant="primary" onClick={create}>
          <Plus size={17} aria-hidden="true" />
          Add wallet
        </ActionButton>
        <ActionButton variant="secondary" disabled={activeCount < 2} onClick={transfer}>
          <ArrowLeftRight size={17} aria-hidden="true" />
          Transfer
        </ActionButton>
        {!list.openingConfirmedAt && (
          <ActionButton variant="ghost" onClick={openings}>
            Set opening balances
          </ActionButton>
        )}
      </div>

      {list.wallets.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {list.wallets.map((w) => (
            <Link
              key={w.id}
              href={`/activity/wallets/${w.id}`}
              className="group block rounded-[22px] transition-transform duration-150 hover:scale-[1.01]"
              onClick={() => setActiveWalletId(w.id)}
            >
              <WalletCard wallet={w} masked={masked} />
              <div className="mt-1.5 flex items-center justify-between px-1 text-xs text-[var(--mute)]">
                <span className="truncate font-medium text-[var(--ink)]">{w.name}</span>
                <span>{walletRoleLabel(w)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function ActivityPane({
  tab,
  list,
  transactions,
  categories,
  filters,
  nextCursor,
  wallet,
  reconciliations = [],
  timeZone,
  locale,
  today,
  initialEntry,
}: {
  tab: "transactions" | "wallets";
  list: WalletList;
  transactions: Transaction[];
  categories: Category[];
  filters: Filters;
  nextCursor?: string;
  wallet?: Wallet;
  reconciliations?: Reconciliation[];
  timeZone: string;
  locale: string;
  today: string;
  initialEntry?: "add" | "transfer";
}) {
  const [modal, show] = useState<Modal | null>(() =>
    initialEntry ? { view: "entry", type: initialEntry === "transfer" ? "TRANSFER" : "EXPENSE" } : null,
  );
  const { masked } = usePrivacy();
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
    <div className="grid gap-4">
      {!wallet && <ActivityTabs tab={tab} />}
      <Feedback text={action.success} />

      {wallet ? (
        <>
          <ExpandedWalletCard wallet={wallet} masked={masked} />

          <Surface className="grid gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="serif text-[28px] leading-tight text-[var(--ink)]">{wallet.name}</h2>
              <span className="eyebrow">{walletRoleLabel(wallet)}</span>
            </div>
            {wallet.allocatedIdr && wallet.allocatedIdr !== "0" && (
              <p className="sub">
                Goal-allocated <AnimatedMoney valueIdr={wallet.allocatedIdr} masked={masked} />
              </p>
            )}
            {wallet.protectedIdr && wallet.protectedIdr !== "0" && (
              <p className="sub">
                Protected <AnimatedMoney valueIdr={wallet.protectedIdr} masked={masked} /> · Spendable{" "}
                <AnimatedMoney valueIdr={wallet.spendableIdr ?? "0"} masked={masked} />
              </p>
            )}
            {wallet.openedAt && (
              <p className="sub">Opening observed {dateLabel(wallet.openedAt, timeZone)}</p>
            )}
            {!wallet.archivedAt && (
              <div className="mt-2 flex flex-wrap gap-2">
                <ActionButton variant="primary" onClick={() => entry("EXPENSE")}>
                  <Plus size={16} aria-hidden="true" />
                  Add entry
                </ActionButton>
                {wallet.type !== "LIABILITY" && (
                  <ActionButton variant="secondary" onClick={() => entry("TRANSFER")}>
                    <ArrowLeftRight size={16} aria-hidden="true" />
                    Transfer
                  </ActionButton>
                )}
                <ActionButton variant="secondary" onClick={() => entry("ADJUSTMENT")}>
                  Adjust balance
                </ActionButton>
                <ActionButton variant="secondary" onClick={() => open({ view: "reconcile" })}>
                  <ClipboardCheck size={16} aria-hidden="true" />
                  Reconcile
                </ActionButton>
                <ActionButton variant="ghost" onClick={() => open({ view: "wallet" })}>
                  Edit wallet
                </ActionButton>
                <ActionButton
                  variant="danger"
                  disabled={wallet.balanceIdr !== "0"}
                  onClick={() => open({ view: "archive" })}
                >
                  Archive
                </ActionButton>
              </div>
            )}
            {!wallet.archivedAt && wallet.balanceIdr !== "0" && (
              <p className="text-xs text-[var(--mute)]">
                Wallet balance must be Rp0 before it can be archived.
              </p>
            )}
          </Surface>

          <section className="grid gap-2" aria-label="Wallet transactions">
            <h2 className="serif text-[26px] text-[var(--ink)]">Activity</h2>
            <ReceiptStrip
              transactions={transactions}
              timeZone={timeZone}
              walletId={wallet.id}
              liability={wallet.type === "LIABILITY"}
              masked={masked}
              emptyMessage="No transactions recorded for this wallet yet."
              onSelect={detail}
              footer={
                nextCursor ? (
                  <Link
                    className="b-btn w-full b-rv-btn"
                    href={activityHref({ walletId: wallet.id, cursor: nextCursor })}
                  >
                    Load more
                  </Link>
                ) : undefined
              }
            />
          </section>

          {reconciliations.length > 0 && (
            <Surface className="grid gap-2">
              <h2 className="serif text-2xl text-[var(--ink)]">Reconciliation history</h2>
              {reconciliations.map((row) => (
                <div key={row.id} className="row">
                  <span className="icon-well">
                    <Check size={17} aria-hidden="true" />
                  </span>
                  <span className="row-copy">
                    <b>{dateLabel(row.observedAt, timeZone)}</b>
                    <small>
                      Counted {masked ? "Rp••••" : money(row.observedIdr, "en-GB")} · Ledger{" "}
                      {masked ? "Rp••••" : money(row.expectedIdr, "en-GB")}
                    </small>
                  </span>
                  <span className="ledger-row-amount">
                    <strong>{masked ? "Rp••••" : money(row.discrepancyIdr, "en-GB", true)}</strong>
                    <small className="label">{row.adjustmentId ? "Adjustment posted" : "Checked"}</small>
                  </span>
                </div>
              ))}
            </Surface>
          )}
        </>
      ) : tab === "wallets" ? (
        <WalletOverview
          list={list}
          masked={masked}
          create={() => open({ view: "wallet" })}
          transfer={() => entry("TRANSFER")}
          openings={() => open({ view: "openings" })}
        />
      ) : (
        <>
          <FilterBar filters={filters} wallets={list.wallets} categories={categories} today={today} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ActionButton variant="ghost" onClick={() => open({ view: "categories" })}>
              <FolderOpen size={16} aria-hidden="true" />
              Manage categories
            </ActionButton>
            {list.wallets.some((w) => !w.archivedAt) ? (
              <ActionButton variant="primary" onClick={() => entry()}>
                <Plus size={17} aria-hidden="true" />
                Add entry
              </ActionButton>
            ) : (
              <Link className="b-btn" data-variant="primary" href="/activity?tab=wallets">
                Set up a wallet
              </Link>
            )}
          </div>

          <ReceiptStrip
            transactions={transactions}
            timeZone={timeZone}
            walletId={filters.walletId}
            liability={list.wallets.some((item) => item.id === filters.walletId && item.type === "LIABILITY")}
            masked={masked}
            onSelect={detail}
            footer={
              filters.cursor || nextCursor ? (
                <div className="flex gap-2">
                  {filters.cursor && (
                    <Link
                      className="b-btn flex-1 b-rv-btn"
                      href={activityHref({ ...filters, cursor: undefined })}
                    >
                      First page
                    </Link>
                  )}
                  {nextCursor && (
                    <Link
                      className="b-btn flex-1 b-rv-btn"
                      href={activityHref({ ...filters, cursor: nextCursor })}
                    >
                      Load more
                    </Link>
                  )}
                </div>
              ) : undefined
            }
          />
        </>
      )}

      <BottomSheet
        open={modal?.view === "wallet"}
        title={wallet ? "Edit wallet" : "Add wallet"}
        busy={action.pending}
        onClose={close}
      >
        <WalletForm wallet={wallet} timeZone={timeZone} action={action} close={close} />
      </BottomSheet>

      <BottomSheet
        open={modal?.view === "openings"}
        title="Opening balances"
        busy={action.pending}
        onClose={close}
      >
        <OpeningWalletsForm timeZone={timeZone} action={action} close={close} />
      </BottomSheet>

      <BottomSheet
        open={modal?.view === "entry"}
        title={
          modal?.view === "entry" && modal.transaction
            ? "Edit entry"
            : modal?.view === "entry" && modal.type === "ADJUSTMENT"
              ? "Adjust balance"
              : "New entry"
        }
        busy={action.pending}
        onClose={close}
      >
        {modal?.view === "entry" && (
          <TransactionForm
            wallets={list.wallets}
            categories={categories}
            original={modal.transaction}
            presetWallet={wallet?.id ?? filters.walletId}
            presetType={modal.type}
            timeZone={timeZone}
            action={action}
            close={close}
          />
        )}
      </BottomSheet>

      <BottomSheet
        open={modal?.view === "categories"}
        title="Categories"
        busy={action.pending}
        onClose={close}
      >
        <CategoryForm categories={categories} action={action} close={close} />
      </BottomSheet>

      <BottomSheet
        open={modal?.view === "reconcile" && Boolean(wallet)}
        title="Reconcile wallet"
        busy={action.pending}
        onClose={close}
      >
        {wallet && (
          <ReconcileForm wallet={wallet} timeZone={timeZone} locale={locale} action={action} close={close} />
        )}
      </BottomSheet>

      <BottomSheet
        open={modal?.view === "detail"}
        title="Transaction"
        onClose={close}
      >
        {modal?.view === "detail" && (
          <TransactionDetailBody
            transaction={modal.transaction}
            timeZone={timeZone}
            masked={masked}
            onEdit={() => open({ view: "entry", transaction: modal.transaction })}
            onReverse={() => open({ view: "reverse", transaction: modal.transaction })}
          />
        )}
      </BottomSheet>

      <BottomSheet
        open={modal?.view === "reverse"}
        title="Reverse transaction?"
        busy={action.pending}
        onClose={close}
      >
        {modal?.view === "reverse" && (
          <form
            className="grid gap-4"
            onSubmit={async (event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              const feeDisposition = fieldText(new FormData(event.currentTarget), "feeDisposition");
              if (
                await action.run(`/api/transactions/${modal.transaction.id}/reversal`, "POST", {
                  feeDisposition: feeDisposition || undefined,
                })
              ) {
                close();
                action.saved("Transaction reversal posted.");
              }
            }}
          >
            <p className="sub">
              Reversal posts on the original transaction date while keeping the full ledger history intact.
            </p>
            {modal.transaction.activeFeeId && (
              <Field id={feeId} label="Linked transfer fee">
                <select className="b-input" id={feeId} name="feeDisposition" required defaultValue="">
                  <option value="">Choose action</option>
                  <option value="retain">Keep fee</option>
                  <option value="reverse">Reverse fee</option>
                </select>
              </Field>
            )}
            <Feedback text={action.error} error />
            <FormFooter close={close} pending={action.pending} label="Reverse transaction" danger />
          </form>
        )}
      </BottomSheet>

      <BottomSheet
        open={modal?.view === "archive" && Boolean(wallet)}
        title="Archive wallet?"
        busy={action.pending}
        onClose={close}
      >
        {wallet && (
          <form
            className="grid gap-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await action.run(`/api/wallets/${wallet.id}`, "PATCH", { archive: true })) {
                close();
                action.saved("Wallet archived.");
              }
            }}
          >
            <p className="sub">
              Archived wallets cannot receive new transactions, but their historical postings remain preserved.
            </p>
            <Feedback text={action.error} error />
            <FormFooter close={close} pending={action.pending} label="Archive wallet" danger />
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
