"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarDays, ChevronRight, History, Lock, Plus, Settings2 } from "lucide-react";
import { Field } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ActionButton, Surface } from "@/components/ui/wallet-primitives";
import { AnimatedMoney } from "@/lib/motion/animated-money";
import { NetworkOverlay, SkeletonBoundary } from "@/lib/loading/skeleton";
import { usePrivacy } from "@/components/shell/experience-context";
import { Feedback, FormFooter, fieldText, useLedgerAction } from "@/modules/ledger/activity/interaction";
import { money, transactionLabel } from "@/modules/ledger/domain/presentation";
import { formatCompactIdr, formatDate } from "@/modules/account/settings/format";
import { resolveWalletVariant, walletSwatchColor } from "@/modules/ledger/wallets/wallet-variant";
import { addDays } from "./math";
import { policyInput, reservationInput, reservationUpdate } from "./contracts";
import { useFinancialSummary } from "./query";
import type { BudgetSummary } from "./summary";

type Budget = NonNullable<BudgetSummary["budget"]>;
type Reservation = Budget["reservations"][number];
type Action = ReturnType<typeof useLedgerAction>;
type Dialog = { type: "policy" | "reservation" | "history" } | { type: "payment" | "cancel"; row: Reservation };

const CATEGORY_HUES = ["#FF8A5B", "#8C9DFF", "#6FD3FF", "#FF6FAE", "#C9A6FF", "#B9C0CC"] as const;

function PolicyForm({ data, action, close }: { data: BudgetSummary; action: Action; close: () => void }) {
  const policy = data.budget?.policy;
  const [caps, setCaps] = useState(policy?.categories ?? []);
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = policyInput.safeParse({
      limitIdr: fieldText(form, "limitIdr"),
      cycle: fieldText(form, "cycle"),
      rollover: form.has("rollover"),
      monthlyThreshold: Number(fieldText(form, "monthlyThreshold")),
      categoryThreshold: Number(fieldText(form, "categoryThreshold")),
      dailyThreshold: Number(fieldText(form, "dailyThreshold")),
      minimumCashIdr: fieldText(form, "minimumCashIdr"),
      categories: caps,
    });
    if (!parsed.success) {
      setError("Check the budget amounts and thresholds. Use whole IDR and 1–100% thresholds.");
      return;
    }
    setError(undefined);
    if (await action.run(policy ? `/api/budgets/${policy.id}` : "/api/budgets", policy ? "PATCH" : "POST", parsed.data)) {
      action.saved("Budget saved.");
      close();
    }
  }

  return (
    <form className="grid gap-4" onSubmit={save}>
      <Field id="budget-limit" label="Cycle budget limit">
        <div className="money-box ledger-amount">
          <span aria-hidden="true">Rp</span>
          <input id="budget-limit" name="limitIdr" inputMode="numeric" required defaultValue={policy?.limitIdr ?? data.draftCapIdr} />
        </div>
      </Field>
      <Field id="budget-cycle" label="Budget cycle">
        <select className="b-input" id="budget-cycle" name="cycle" defaultValue={policy?.cycle ?? "calendar"}>
          <option value="calendar">Calendar month</option>
          <option value="payday" disabled={data.payday === null}>
            Payday cycle
          </option>
        </select>
      </Field>
      <label className="ledger-check">
        <input type="checkbox" name="rollover" defaultChecked={policy?.rollover} />
        Roll over positive unused budget from the prior period
      </label>
      <div className="grid grid-cols-2 gap-3">
        {[
          { key: "monthlyThreshold", label: "Monthly alert (%)", value: policy?.monthlyThreshold ?? 80 },
          { key: "categoryThreshold", label: "Category alert (%)", value: policy?.categoryThreshold ?? 80 },
          { key: "dailyThreshold", label: "Daily alert (%)", value: policy?.dailyThreshold ?? 100 },
          { key: "minimumCashIdr", label: "Low cash warning (Rp)", value: policy?.minimumCashIdr ?? "0" },
        ].map(({ key, label, value }) => (
          <Field key={key} id={key} label={label}>
            <input id={key} name={key} className="b-input" inputMode="numeric" required defaultValue={value} />
          </Field>
        ))}
      </div>

      <h3 className="serif text-xl text-[var(--ink)]">Category caps</h3>
      {caps.map((row) => {
        const name = data.categories.find(({ id }) => id === row.categoryId)?.name ?? "Category";
        return (
          <div className="flex items-end gap-2" key={row.categoryId}>
            <div className="flex-1">
              <Field id={"cap-" + row.categoryId} label={name}>
                <input
                  className="b-input"
                  id={"cap-" + row.categoryId}
                  inputMode="numeric"
                  required
                  value={row.limitIdr}
                  onChange={(event) =>
                    setCaps(caps.map((item) => (item.categoryId === row.categoryId ? { ...item, limitIdr: event.target.value } : item)))
                  }
                />
              </Field>
            </div>
            <ActionButton
              variant="ghost"
              aria-label={`Remove ${name} cap`}
              onClick={() => setCaps(caps.filter((item) => item.categoryId !== row.categoryId))}
            >
              Remove
            </ActionButton>
          </div>
        );
      })}

      {data.categories.some(({ archivedAt }) => !archivedAt) ? (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field id="new-cap" label="Add category cap">
              <select className="b-input" id="new-cap" value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">Choose category</option>
                {data.categories
                  .filter((row) => !row.archivedAt && !caps.some(({ categoryId }) => categoryId === row.id))
                  .map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
          <ActionButton
            variant="secondary"
            disabled={!category || caps.length >= 40}
            onClick={() => {
              const transport = data.categories.find(({ id }) => id === category)?.name === "Transportasi";
              setCaps([...caps, { categoryId: category, limitIdr: transport && data.draftTransportIdr !== "0" ? data.draftTransportIdr : "" }]);
              setCategory("");
            }}
          >
            Add cap
          </ActionButton>
        </div>
      ) : (
        <p className="sub">Default categories become available after saving your first budget.</p>
      )}
      <Feedback text={error ?? action.error} error />
      <FormFooter close={close} pending={action.pending} label="Save budget" />
    </form>
  );
}

function ReservationForm({ data, budget, action, close }: { data: BudgetSummary; budget: Budget; action: Action; close: () => void }) {
  const [error, setError] = useState<string>();
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const parsed = reservationInput.safeParse({
          name: fieldText(values, "name"),
          amountIdr: fieldText(values, "amountIdr"),
          dueOn: fieldText(values, "dueOn"),
          budgetIncluded: values.has("budgetIncluded"),
        });
        if (!parsed.success) {
          setError("Enter a name, whole IDR amount, and due date.");
          return;
        }
        setError(undefined);
        if (await action.run(`/api/budgets/${budget.id}/reservations`, "POST", parsed.data)) {
          action.saved("Reservation saved.");
          close();
        }
      }}
    >
      <Field id="reservation-name" label="Obligation name">
        <input className="b-input" id="reservation-name" name="name" required maxLength={80} />
      </Field>
      <Field id="reservation-amount" label="Amount (Rp)">
        <input className="b-input" id="reservation-amount" name="amountIdr" inputMode="numeric" required />
      </Field>
      <Field id="reservation-due" label="Due date">
        <input className="b-input" id="reservation-due" name="dueOn" type="date" defaultValue={data.on} required />
      </Field>
      <label className="ledger-check">
        <input type="checkbox" name="budgetIncluded" defaultChecked />
        Count inside cycle budget limit
      </label>
      <Feedback text={error ?? action.error} error />
      <FormFooter close={close} pending={action.pending} label="Save reservation" />
    </form>
  );
}

function DailySpendingSvg({ budget, masked }: { budget: Budget; masked: boolean }) {
  const rows = budget.daily.slice(-20);
  if (!rows.length) {
    return <p className="sub">Daily spending appears here after your first transactions.</p>;
  }
  const allowance = Number(BigInt(budget.recommendedIdr));
  const dailySpend = rows.map((row, idx) => {
    const curr = Number(BigInt(row.cumulativeIdr));
    const prev = idx > 0 ? Number(BigInt(rows[idx - 1].cumulativeIdr)) : 0;
    return { day: row.day, spent: Math.max(0, curr - prev) };
  });
  const maxVal = Math.max(allowance * 1.35, ...dailySpend.map((d) => d.spent), 1);
  const W = 340;
  const H = 160;
  const x0 = 44;
  const bw = Math.max(6, Math.min(12, Math.floor((W - x0 - 8) / Math.max(1, dailySpend.length) - 3)));
  const gap = dailySpend.length > 1 ? (W - x0 - 4 - dailySpend.length * bw) / (dailySpend.length - 1) : 0;
  const Y = (v: number) => 14 + (1 - v / maxVal) * (H - 36);
  const overCount = dailySpend.filter((d) => allowance > 0 && d.spent > allowance).length;

  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="serif text-2xl text-[var(--ink)]">Spending history</h2>
        <span className="sub">{overCount} days above allowance</span>
      </div>
      <svg
        className="block h-auto w-full overflow-visible"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Daily spending chart. ${overCount} of ${dailySpend.length} days above daily allowance.`}
      >
        {[0, maxVal * 0.33, maxVal * 0.66, maxVal].map((v, idx) => (
          <g key={idx}>
            <line x1={x0} x2={W} y1={Y(v)} y2={Y(v)} stroke="rgba(255,240,220,0.1)" />
            <text x={x0 - 6} y={Y(v) + 3} textAnchor="end" className="fill-[var(--mute)] text-[10px]">
              {v === 0 ? "0" : masked ? "••" : formatCompactIdr(Math.round(v).toString())}
            </text>
          </g>
        ))}
        {allowance > 0 && (
          <>
            <line
              x1={x0}
              x2={W}
              y1={Y(allowance)}
              y2={Y(allowance)}
              stroke="var(--ice)"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
            <text x={W} y={Y(allowance) - 5} textAnchor="end" className="fill-[var(--ice)] text-[10px]">
              Allowance {masked ? "Rp••" : formatCompactIdr(Math.round(allowance).toString())}
            </text>
          </>
        )}
        {dailySpend.map((d, i) => {
          const isToday = i === dailySpend.length - 1;
          const fill = isToday ? "var(--ice)" : allowance > 0 && d.spent > allowance ? "var(--warn)" : "var(--pearl)";
          return (
            <rect
              key={d.day}
              x={x0 + i * (bw + gap)}
              y={Y(d.spent)}
              width={bw}
              height={Math.max(1, Y(0) - Y(d.spent))}
              rx="3"
              fill={fill}
              opacity={isToday ? 1 : 0.82}
            />
          );
        })}
        <text x={x0} y={H - 4} className="fill-[var(--mute)] text-[10px]">
          {rows[0].day.slice(5)}
        </text>
        <text x={W} y={H - 4} textAnchor="end" className="fill-[var(--mute)] text-[10px]">
          {rows[rows.length - 1].day.slice(5)}
        </text>
      </svg>
      <p className="flex flex-wrap items-center gap-3 text-xs text-[var(--mute)]">
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--pearl)]" /> Within allowance
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--warn)]" /> Above
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--ice)]" /> Latest
        </span>
      </p>
    </div>
  );
}

export function BudgetPage({ initial }: { initial: BudgetSummary }) {
  const { data, isError, isFetching } = useFinancialSummary(initial);
  const { masked } = usePrivacy();
  const { budget } = data;
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const action = useLedgerAction();
  const close = () => setDialog(null);
  function open(next: Dialog) {
    action.setError(undefined);
    setDialog(next);
  }
  const isCurrent = data.on === data.today;
  const protectedWallets = data.wallets.filter((w) => !w.archivedAt && (w.protected || w.type === "SAVINGS"));

  const allowanceUsedPct = (() => {
    if (!budget) return 0;
    const rec = BigInt(budget.recommendedIdr);
    const rem = BigInt(budget.todayRemainingIdr);
    if (rec <= 0n) return 100;
    const spent = rec > rem ? rec - rem : 0n;
    return Math.max(0, Math.min(100, Number((spent * 100n) / rec)));
  })();

  const visibleGroups = budget
    ? budget.groups.filter((row) => row.limitIdr !== null || row.spentIdr !== "0")
    : [];

  return (
    <div className="grid gap-4">
      <NetworkOverlay refreshing={isFetching} />
      {isError && (
        <p role="alert" className="form-note form-error">
          Showing your last confirmed budget figures. Reload to retry.
        </p>
      )}
      <Feedback text={action.success} />
      {!isCurrent && (
        <Link href="/plan" className="b-btn justify-self-start" data-variant="ghost">
          Return to current cycle
        </Link>
      )}

      {budget ? (
        <>
          <p className="sub">
            Cycle {formatDate(budget.start)} – {formatDate(addDays(budget.end, -1))} · {budget.daysLeft} days
            remaining
            {data.daysUntilPayday !== null ? ` · ${data.daysUntilPayday} days to payday` : ""}
          </p>

          {/* Daily Allowance Hero Card */}
          <SkeletonBoundary componentKey="allowance" status="ready">
            <Surface className="grid gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="eyebrow">Daily allowance</p>
                <span className="sub">
                  {budget.policy.cycle === "payday" ? "Payday cycle" : "Calendar month"}
                </span>
              </div>
              <p className="serif text-[42px] leading-none text-[var(--ink)]">
                <AnimatedMoney valueIdr={budget.todayRemainingIdr} masked={masked} />
                <small className="ml-1.5 font-sans text-[13px] text-[var(--mute)]">left today</small>
              </p>
              <div className="b-tray">
                <i className="b-tray-fill" style={{ width: `${allowanceUsedPct}%` }} />
              </div>
              <p className="sub">
                Safe pace <AnimatedMoney valueIdr={budget.recommendedIdr} masked={masked} /> / day
                {BigInt(budget.carryIdr) > 0n && (
                  <>
                    {" "}
                    · includes <AnimatedMoney valueIdr={budget.carryIdr} masked={masked} /> rollover
                  </>
                )}
              </p>
            </Surface>
          </SkeletonBoundary>

          {/* Segmented Monthly Budget Meter */}
          <SkeletonBoundary componentKey="budget" status="ready">
            <Surface className="grid gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="serif text-2xl text-[var(--ink)]">Monthly budget</h2>
                <span className="sub num">
                  <AnimatedMoney valueIdr={budget.limitIdr} masked={masked} />
                </span>
              </div>

              <div className="b-seg-meter" role="img" aria-label="Budget used by category">
                {visibleGroups
                  .filter((g) => BigInt(g.spentIdr) > 0n)
                  .map((g, idx) => (
                    <i
                      key={g.id ?? idx}
                      style={{
                        flexGrow: Math.max(1, Number(BigInt(g.spentIdr))),
                        background: CATEGORY_HUES[idx % CATEGORY_HUES.length],
                      }}
                    />
                  ))}
                {BigInt(budget.remainingBudgetIdr) > 0n && (
                  <i
                    className="is-rest"
                    style={{ flexGrow: Math.max(1, Number(BigInt(budget.remainingBudgetIdr))) }}
                  />
                )}
              </div>

              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="eyebrow">Spent</dt>
                  <dd className="num mt-0.5 text-xl font-semibold text-[var(--ink)]">
                    <AnimatedMoney valueIdr={budget.spentIdr} masked={masked} />
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow">Remaining</dt>
                  <dd
                    className={`num mt-0.5 text-xl font-semibold ${
                      BigInt(budget.remainingBudgetIdr) >= 0n ? "pos" : "text-[var(--warn)]"
                    }`}
                  >
                    <AnimatedMoney valueIdr={budget.remainingBudgetIdr} masked={masked} />
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 pt-1">
                {isCurrent && (
                  <ActionButton variant="primary" onClick={() => open({ type: "policy" })}>
                    <Settings2 size={16} aria-hidden="true" />
                    Edit budget
                  </ActionButton>
                )}
                <ActionButton variant="ghost" onClick={() => open({ type: "history" })}>
                  <History size={16} aria-hidden="true" />
                  Period history
                </ActionButton>
              </div>
            </Surface>
          </SkeletonBoundary>

          {/* Category Envelopes with coin-stack trays */}
          <SkeletonBoundary componentKey="categories" status="ready">
            <section className="grid gap-2.5" aria-label="Category envelopes">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="serif text-[26px] text-[var(--ink)]">Envelopes</h2>
                {isCurrent && (
                  <button
                    type="button"
                    className="text-xs font-semibold text-[var(--ice)] underline underline-offset-2"
                    onClick={() => open({ type: "policy" })}
                  >
                    Manage caps
                  </button>
                )}
              </div>

              {visibleGroups.length > 0 ? (
                <ul className="grid list-none gap-2.5 p-0">
                  {visibleGroups.map((row, idx) => {
                    const hue = CATEGORY_HUES[idx % CATEGORY_HUES.length];
                    const pct = row.utilization !== null ? Number(row.utilization) : 0;
                    const warn = row.limitIdr !== null && pct >= 85;
                    const rem = row.limitIdr ? (BigInt(row.limitIdr) - BigInt(row.spentIdr)).toString() : null;
                    return (
                      <li
                        key={row.id ?? "none"}
                        className={`b-env ${warn ? "is-warn" : ""}`}
                        style={{ ["--hue" as string]: hue }}
                      >
                        <div className="flex items-center gap-2 text-sm">
                          <i className="h-2.5 w-2.5 rounded-full" style={{ background: hue }} aria-hidden="true" />
                          <b className="flex-1 truncate font-semibold text-[var(--ink)]">{row.name}</b>
                          <span className="num text-[13px] font-semibold">
                            <AnimatedMoney valueIdr={row.spentIdr} masked={masked} />
                            {row.limitIdr && (
                              <em className="ml-1 not-italic text-[var(--mute)]">
                                / <AnimatedMoney valueIdr={row.limitIdr} masked={masked} />
                              </em>
                            )}
                          </span>
                        </div>
                        {row.limitIdr && (
                          <div
                            className="b-tray b-coin"
                            role="meter"
                            aria-label={row.name}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(pct)}
                          >
                            <i className="b-coin-fill" style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                        )}
                        <p className={`flex items-center gap-1.5 text-xs ${warn ? "text-[var(--warn)]" : "text-[var(--mute)]"}`}>
                          {warn && <AlertTriangle size={13} aria-hidden="true" />}
                          {row.limitIdr && rem !== null
                            ? `${Math.round(pct)}% used · ${masked ? "Rp••••" : money(rem, "en-GB")} left`
                            : "No category cap set"}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="sub">No category spending or caps yet this cycle.</p>
              )}
            </section>
          </SkeletonBoundary>

          {/* Pure Inline SVG Daily Spending History */}
          <SkeletonBoundary componentKey="spendChart" status="ready">
            <Surface>
              <DailySpendingSvg budget={budget} masked={masked} />
            </Surface>
          </SkeletonBoundary>

          {/* Reservations (M2 obligations) */}
          <Surface className="grid gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="serif text-2xl text-[var(--ink)]">Reserved obligations</h2>
              {isCurrent && (
                <ActionButton variant="ghost" onClick={() => open({ type: "reservation" })}>
                  <Plus size={15} aria-hidden="true" />
                  Add
                </ActionButton>
              )}
            </div>
            {!budget.reservations.length && <p className="sub">No reserved obligations this cycle.</p>}
            {budget.reservations.map((row) => (
              <div key={row.id} className="grid gap-1.5 border-t border-[var(--line)] pt-2.5 first:border-t-0 first:pt-0">
                <div className="flex items-baseline justify-between gap-2">
                  <b className="text-sm font-semibold text-[var(--ink)]">{row.name}</b>
                  <span className="num text-sm font-semibold">
                    <AnimatedMoney valueIdr={row.outstandingIdr} masked={masked} />
                  </span>
                </div>
                <p className="sub">
                  Due {formatDate(row.dueOn)} · {row.budgetIncluded ? "Included in budget" : "Outside budget"}
                </p>
                {isCurrent && !row.matchedId && (
                  <div className="flex gap-2 pt-1">
                    <ActionButton variant="secondary" onClick={() => open({ type: "payment", row })}>
                      Link expense
                    </ActionButton>
                    <ActionButton variant="danger" onClick={() => open({ type: "cancel", row })}>
                      Cancel
                    </ActionButton>
                  </div>
                )}
              </div>
            ))}
          </Surface>

          {/* Protected Savings */}
          <Surface className="grid gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="serif flex items-center gap-2 text-2xl text-[var(--ink)]">
                <Lock size={17} aria-hidden="true" />
                Protected savings
              </h2>
              <span className="sub num">
                <AnimatedMoney valueIdr={data.totals.protectedIdr} masked={masked} />
              </span>
            </div>
            {protectedWallets.length > 0 && (
              <ul className="grid list-none gap-2 p-0">
                {protectedWallets.map((w) => (
                  <li key={w.id} className="flex items-center gap-2.5 text-sm">
                    <i
                      className="h-4 w-6 rounded shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]"
                      style={{ background: walletSwatchColor(resolveWalletVariant(w)) }}
                      aria-hidden="true"
                    />
                    <span className="flex-1 truncate">{w.name}</span>
                    <b className="num">
                      <AnimatedMoney valueIdr={w.balanceIdr} masked={masked} />
                    </b>
                  </li>
                ))}
              </ul>
            )}
            <p className="sub">
              Excluded from spendable cash. Moving protected funds requires an explicit transfer you confirm.
            </p>
          </Surface>
        </>
      ) : (
        <Surface className="grid gap-3">
          <h2 className="serif text-2xl text-[var(--ink)]">No budget this cycle</h2>
          <p className="sub">Set a monthly spending cap to unlock daily allowance pacing and category envelopes.</p>
          {isCurrent && (
            <ActionButton variant="primary" className="justify-self-start" onClick={() => open({ type: "policy" })}>
              Create budget
            </ActionButton>
          )}
        </Surface>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href="/settings" className="b-btn" data-variant="ghost">
          <CalendarDays size={16} aria-hidden="true" />
          Payday settings
        </Link>
        <Link href="/activity?tab=wallets" className="b-btn" data-variant="ghost">
          Manage protected wallets
        </Link>
      </div>

      <BottomSheet open={dialog?.type === "policy"} title={budget ? "Edit budget" : "Create budget"} busy={action.pending} onClose={close}>
        <PolicyForm data={data} action={action} close={close} />
      </BottomSheet>

      <BottomSheet open={dialog?.type === "reservation" && Boolean(budget)} title="Add reservation" busy={action.pending} onClose={close}>
        {budget && <ReservationForm data={data} budget={budget} action={action} close={close} />}
      </BottomSheet>

      <BottomSheet open={dialog?.type === "history"} title="Budget history" onClose={close}>
        <div className="grid gap-1">
          {data.previousPeriods.length ? (
            data.previousPeriods.map((item) => (
              <Link key={item.on} href={`/plan?on=${item.on}`} className="row" onClick={close}>
                <span className="row-copy">
                  <b>
                    {formatDate(item.start)} – {formatDate(item.on)}
                  </b>
                  <small className="num">
                    {masked ? "Rp••••" : `${money(item.spentIdr, "en-GB")} / ${money(item.limitIdr, "en-GB")}`}
                  </small>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            ))
          ) : (
            <p className="sub">No previous budget periods recorded yet.</p>
          )}
        </div>
      </BottomSheet>

      <BottomSheet
        open={(dialog?.type === "payment" || dialog?.type === "cancel") && Boolean(budget)}
        title={dialog?.type === "payment" ? "Link expense" : "Cancel reservation?"}
        busy={action.pending}
        onClose={close}
      >
        {(dialog?.type === "payment" || dialog?.type === "cancel") && budget && (
          <form
            className="grid gap-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const body = reservationUpdate.safeParse(
                dialog.type === "cancel" ? { cancel: true } : { paymentId: fieldText(form, "paymentId") },
              );
              if (!body.success) return;
              if (await action.run(`/api/budgets/${budget.id}/reservations/${dialog.row.id}`, "PATCH", body.data)) {
                action.saved("Reservation updated.");
                close();
              }
            }}
          >
            <p className="font-semibold">{dialog.row.name}</p>
            {dialog.type === "payment" && <PaymentPicker recent={data.recent} />}
            <Feedback text={action.error} error />
            <FormFooter
              close={close}
              pending={action.pending}
              label={dialog.type === "payment" ? "Link expense" : "Cancel reservation"}
              danger={dialog.type === "cancel"}
            />
          </form>
        )}
      </BottomSheet>
    </div>
  );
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
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-3">
      <Field id="reservation-payment" label="Posted expense">
        <select id="reservation-payment" name="paymentId" className="b-input" required defaultValue="">
          <option value="">Choose expense</option>
          {rows.map((row) => (
            <option key={row.id} value={row.id}>
              {row.description || transactionLabel[row.type]} · {money(row.amountIdr, "en-GB")}
            </option>
          ))}
        </select>
      </Field>
      {!end && (
        <ActionButton variant="ghost" onClick={more} disabled={loading}>
          {loading ? "Loading…" : "Load more expenses"}
        </ActionButton>
      )}
      {error && (
        <p className="form-note form-error" role="alert">
          Could not load expenses. Please try again.
        </p>
      )}
    </div>
  );
}
