"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Crosshair, Flag, ShieldCheck } from "lucide-react";
import { Field } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ActionButton, Surface } from "@/components/ui/wallet-primitives";
import { AnimatedMoney } from "@/lib/motion/animated-money";
import { EmptyCard, SkeletonBoundary } from "@/lib/loading/skeleton";
import { usePrivacy } from "@/components/shell/experience-context";
import { Feedback, FormFooter, fieldText, useLedgerAction } from "@/modules/ledger/activity/interaction";
import { money } from "@/modules/ledger/domain/presentation";
import { formatCompactIdr, formatDate, formatPercent } from "@/modules/account/settings/format";
import { summarize } from "@/modules/budget/summary";
import type { Account } from "@/modules/account/settings/schema";
import {
  funding,
  goalDraft,
  kinds,
  measurements,
  projectionInput,
  type Goal,
  type GoalDraft,
  type GoalHistory,
  type ProjectionInput,
  type Wealth,
} from "./contracts";
import { goalMetrics, projectWealth } from "./math";

const kindLabel: Record<Goal["kind"], string> = {
  emergency: "Emergency fund",
  wealth: "Wealth target",
  savings: "Savings goal",
  purchase: "Purchase goal",
  custom: "Custom goal",
};
const measureLabel: Record<Goal["measurement"], string> = {
  funded: "Allocated funds",
  net_worth: "Net worth",
  savings: "Eligible savings",
  liquid: "Liquid assets",
};
const statusLabel: Record<Goal["status"], string> = {
  active: "Active",
  paused: "Paused",
  completed: "Completed",
  archived: "Archived",
};
const tabs = { overview: "Overview", goals: "Goals", projection: "Projection", portfolio: "Portfolio" } as const;
export type WealthTab = keyof typeof tabs;
type Settings = Account["settings"];
type Action = ReturnType<typeof useLedgerAction>;

const primaryMilestones = ["10000000", "25000000", "50000000", "75000000", "100000000"];

const blankProjection: ProjectionInput = {
  mode: "expected",
  salaryIdr: "0",
  livingIdr: "0",
  extraExpensesIdr: "0",
  extraIncomeIdr: "0",
  bonusIdr: "0",
  bonusFrequency: 0,
  bonusMonths: [],
};

function showDate(date: string) {
  return formatDate(date, "UTC");
}

function goalEstimate(goal: Goal, on: string) {
  return projectWealth(on, goal.progressIdr, goal.targetIdr, goal.targetDate, {
    ...blankProjection,
    mode: "conservative",
    plannedIdr: goal.contributionIdr,
  });
}

function Tiles({ entries }: { entries: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2.5">
      {entries.map(([label, value]) => (
        <div
          key={label}
          className="rounded-2xl bg-[rgba(255,240,220,0.04)] p-3 shadow-[inset_0_0_0_1px_var(--line)]"
        >
          <dt className="text-[11px] uppercase tracking-[0.06em] text-[var(--mute)]">{label}</dt>
          <dd className="num mt-1 text-sm font-semibold text-[var(--ink)]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function GoalProgressBar({ goal, masked }: { goal: Goal; masked: boolean }) {
  const { percent } = goalMetrics(goal);
  const pct = Math.max(0, Math.min(100, Number(percent ?? "0")));
  return (
    <div className="grid gap-1.5">
      <div className="b-tray" role="meter" aria-label={goal.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <i className="b-tray-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="sub num">
        {percent !== null ? formatPercent(percent) : "—"} ·{" "}
        <AnimatedMoney valueIdr={goal.progressIdr} masked={masked} /> of{" "}
        <AnimatedMoney valueIdr={goal.targetIdr} masked={masked} />
      </p>
    </div>
  );
}

export function GoalCard({ goal, on }: { goal: Goal; on: string }) {
  const { masked } = usePrivacy();
  const Icon = goal.kind === "emergency" ? ShieldCheck : goal.kind === "wealth" ? Crosshair : Flag;
  const estimate = goalEstimate(goal, on);
  return (
    <Surface className="grid gap-2.5">
      <Link href={`/wealth/goals/${goal.id}`} className="flex items-center gap-3">
        <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[rgba(255,240,220,0.08)] text-[var(--pearl)]">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[15px] font-semibold text-[var(--ink)]">{goal.name}</b>
          <small className="block text-xs text-[var(--mute)]">
            {measureLabel[goal.measurement]} · {statusLabel[goal.status]}
          </small>
        </span>
      </Link>
      <GoalProgressBar goal={goal} masked={masked} />
      <p className="sub">
        {estimate.completion ? `Estimated ${showDate(estimate.completion)}` : "Completion estimate unavailable"}
      </p>
    </Surface>
  );
}

function NetWorthJourneySvg({
  actualPoints,
  estimatePoints,
  milestones,
  masked,
}: {
  actualPoints: { label: string; value: number }[];
  estimatePoints: { label: string; value: number }[];
  milestones: number[];
  masked: boolean;
}) {
  if (!actualPoints.length) {
    return <p className="sub">Add a wallet balance to begin plotting your net worth journey.</p>;
  }
  const all = [...actualPoints, ...estimatePoints];
  const totalCount = Math.max(1, actualPoints.length + estimatePoints.length - 1);
  const W = 340;
  const H = 200;
  const L = 48;
  const Rr = 10;
  const Tp = 14;
  const B = 24;

  const maxVal = Math.max(...all.map((p) => p.value), ...(milestones.length ? [Math.max(...milestones)] : []), 1);
  const minVal = Math.min(0, ...all.map((p) => p.value));
  const span = Math.max(1, maxVal - minVal);
  const X = (i: number) => L + (i / totalCount) * (W - L - Rr);
  const Y = (v: number) => Tp + (1 - (v - minVal) / span) * (H - Tp - B);

  const n0 = actualPoints.length - 1;
  const actualPath = actualPoints.map((p, i) => `${i === 0 ? "M" : "L"}${X(i).toFixed(1)},${Y(p.value).toFixed(1)}`).join("");
  const estSource = [actualPoints[n0], ...estimatePoints];
  const estimatePath = estSource
    .map((p, i) => `${i === 0 ? "M" : "L"}${X(n0 + i).toFixed(1)},${Y(p.value).toFixed(1)}`)
    .join("");

  const gridTicks = [minVal, minVal + span * 0.5, maxVal];

  return (
    <div className="grid gap-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label="Net worth journey showing actual history and deterministic estimate"
      >
        <defs>
          <linearGradient id="nw-actual-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b6a4ff" stopOpacity="0.32" />
            <stop offset="1" stopColor="#b6a4ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {gridTicks.map((v, idx) => (
          <g key={idx}>
            <line x1={L} x2={W - Rr} y1={Y(v)} y2={Y(v)} stroke="rgba(255,240,220,0.12)" strokeDasharray="2 4" />
            <text x={L - 6} y={Y(v) + 3} textAnchor="end" className="fill-[var(--mute)] text-[10px]">
              {masked ? "••" : formatCompactIdr(Math.round(v).toString())}
            </text>
          </g>
        ))}
        <path
          d={`${actualPath}L${X(n0).toFixed(1)},${H - B}L${X(0).toFixed(1)},${H - B}Z`}
          fill="url(#nw-actual-area)"
        />
        <path d={actualPath} fill="none" stroke="var(--pearl)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {estimatePoints.length > 0 && (
          <>
            <path
              d={estimatePath}
              fill="none"
              stroke="var(--ice)"
              strokeWidth="2.1"
              strokeDasharray="3 6"
              strokeLinecap="round"
            />
            <text
              x={X(n0 + Math.max(1, Math.floor(estimatePoints.length * 0.45)))}
              y={Math.max(16, Y(estSource[Math.min(estSource.length - 1, Math.max(1, Math.floor(estimatePoints.length * 0.45)))].value) - 10)}
              textAnchor="middle"
              className="fill-[var(--ice)] text-[9px] font-bold tracking-[0.14em]"
            >
              ESTIMATE
            </text>
          </>
        )}
        <circle cx={X(n0)} cy={Y(actualPoints[n0].value)} r="5" fill="var(--pearl)" stroke="#171513" strokeWidth="2" />
        <text x={X(0)} y={H - 6} className="fill-[var(--mute)] text-[10px]">
          {actualPoints[0].label}
        </text>
        <text x={X(totalCount)} y={H - 6} textAnchor="end" className="fill-[var(--mute)] text-[10px]">
          {(estimatePoints.at(-1) ?? actualPoints[n0]).label}
        </text>
      </svg>
      <p className="flex flex-wrap items-center gap-4 text-xs text-[var(--mute)]">
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-[3px] w-5 bg-[var(--pearl)]" /> Actual
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-[3px] w-5 border-t-2 border-dashed border-[var(--ice)]" /> Estimate (0% return projection)
        </span>
      </p>
    </div>
  );
}

export function WealthPane({
  data,
  tab,
  settings,
  goal,
}: {
  data: Wealth;
  tab: WealthTab;
  settings: Settings;
  goal?: Goal;
}) {
  const { masked } = usePrivacy();
  const [editing, setEditing] = useState<Goal | GoalDraft>();
  const [range, setRange] = useState(6);
  const action = useLedgerAction();
  const summary = summarize(data.budget);
  const available = data.goals.filter((g) => g.status !== "archived");
  const primary = available.find((g) => g.primary);
  const emergency = available.find((g) => g.kind === "emergency");
  const active = available.filter((g) => g.status === "active");
  const end = data.periods.at(-1);
  const previous = data.periods.at(-2);
  const growth = end && previous ? (BigInt(end.netWorthIdr) - BigInt(previous.netWorthIdr)).toString() : null;

  // Deterministic M4 projection for overview estimate curve
  const saved = data.projection;
  const planned: ProjectionInput = saved
    ? { ...saved, plannedIdr: saved.plannedIdr ?? undefined }
    : {
        ...blankProjection,
        salaryIdr: settings.salaryIdr,
        livingIdr: settings.livingBudgetIdr,
        bonusIdr: settings.maximumBonusIdr,
        bonusFrequency: settings.bonusFrequency,
      };
  const overviewProj = projectWealth(
    data.budget.on,
    summary.totals.netWorthIdr,
    primary?.targetIdr ?? settings.wealthTargetIdr,
    primary?.targetDate ?? null,
    planned,
  );

  const actualChartPts = data.periods.slice(-range).map((p) => ({
    label: p.day.slice(0, 7),
    value: Number(BigInt(p.netWorthIdr)),
  }));
  const estimateChartPts = overviewProj.rows.slice(0, 6).map((r) => ({
    label: r.day.slice(0, 7),
    value: Number(BigInt(r.projectedIdr)),
  }));

  const milestoneAmounts = (primary?.milestones.length ? primary.milestones : primaryMilestones).slice(0, 5);
  const currentNetBig = BigInt(primary?.progressIdr ?? summary.totals.netWorthIdr);
  const reachedCount = milestoneAmounts.filter((m) => currentNetBig >= BigInt(m)).length;
  const milestonePct =
    milestoneAmounts.length > 1
      ? Math.min(100, Math.round((Math.max(0, reachedCount - 1) / (milestoneAmounts.length - 1)) * 100))
      : 0;

  function suggestion(kind: "wealth" | "emergency"): GoalDraft {
    const targetIdr = kind === "wealth" ? settings.wealthTargetIdr : settings.emergencyTargetIdr;
    return {
      kind,
      name: kind === "wealth" ? "Primary wealth target" : "Emergency fund",
      description: "",
      targetIdr,
      measurement: kind === "wealth" ? "net_worth" : "funded",
      contributionIdr: "0",
      priority: 1,
      formula: false,
      essentialIdr: kind === "emergency" ? settings.livingBudgetIdr : undefined,
      coverageMonths: kind === "emergency" ? 6 : undefined,
      includeEmergency: true,
      primary: kind === "wealth",
      walletIds: [],
      milestones:
        kind === "wealth"
          ? [...new Set([...primaryMilestones.filter((value) => BigInt(value) <= BigInt(targetIdr)), targetIdr])]
          : [],
    };
  }
  const newGoal: GoalDraft = {
    ...suggestion("emergency"),
    name: "",
    targetIdr: "",
    kind: "savings",
    essentialIdr: undefined,
    coverageMonths: undefined,
  };
  function close() {
    setEditing(undefined);
    action.setError(undefined);
  }

  return (
    <div className="grid gap-4">
      <nav className="b-seg" aria-label="Wealth sections">
        {Object.entries(tabs).map(([key, label]) => (
          <Link
            key={key}
            href={key === "overview" ? "/wealth" : `/wealth?tab=${key}`}
            className="b-seg-btn"
            aria-pressed={tab === key}
            aria-current={tab === key ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      <Feedback text={action.success} />

      {goal ? (
        <GoalDetail goal={goal} data={data} action={action} edit={() => setEditing(goal)} />
      ) : (
        <>
          {tab === "overview" && (
            <>
              <SkeletonBoundary componentKey="netWorth" status="ready">
                <section className="grid gap-1">
                  <p className="eyebrow">Net worth journey</p>
                  <p className="serif text-[44px] leading-none text-[var(--ink)]">
                    <AnimatedMoney valueIdr={summary.totals.netWorthIdr} masked={masked} />
                  </p>
                  <p className="sub">
                    {growth === null ? (
                      "Monthly delta unavailable yet"
                    ) : (
                      <>
                        This month <AnimatedMoney valueIdr={growth} signed masked={masked} />
                      </>
                    )}
                  </p>
                </section>
              </SkeletonBoundary>

              <SkeletonBoundary componentKey="projection" status="ready">
                <Surface className="grid gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="serif text-2xl text-[var(--ink)]">Actual vs. estimate</h2>
                    <div className="flex gap-1.5" role="group" aria-label="History range">
                      {[6, 12].map((n) => (
                        <ActionButton
                          key={n}
                          variant={range === n ? "primary" : "ghost"}
                          aria-pressed={range === n}
                          onClick={() => setRange(n)}
                        >
                          {n}m
                        </ActionButton>
                      ))}
                    </div>
                  </div>
                  <NetWorthJourneySvg
                    actualPoints={actualChartPts}
                    estimatePoints={estimateChartPts}
                    milestones={milestoneAmounts.map((m) => Number(BigInt(m)))}
                    masked={masked}
                  />
                </Surface>
              </SkeletonBoundary>

              <SkeletonBoundary componentKey="milestones" status="ready">
                <section className="grid gap-2" aria-label="Milestone map">
                  <h2 className="serif text-[26px] text-[var(--ink)]">Milestone map</h2>
                  <ol className="b-mmap" style={{ ["--p" as string]: `${milestonePct}%` }}>
                    {milestoneAmounts.map((m, idx) => {
                      const done = currentNetBig >= BigInt(m);
                      const isNext = !done && idx === reachedCount;
                      return (
                        <li key={m} className={done ? "is-done" : isNext ? "is-next" : undefined}>
                          <i>{done ? <Check size={14} aria-hidden="true" /> : idx + 1}</i>
                          <b className="text-xs font-semibold">{formatCompactIdr(m)}</b>
                          <small className="text-[11px] text-[var(--mute)]">{done ? "Reached" : "Target"}</small>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              </SkeletonBoundary>

              <Surface className="grid gap-3">
                <h2 className="serif text-2xl text-[var(--ink)]">Fund distribution</h2>
                <Tiles
                  entries={[
                    ["Liquid assets", <AnimatedMoney key="liq" valueIdr={data.cash.liquidIdr} masked={masked} />],
                    ["Protected savings", <AnimatedMoney key="prot" valueIdr={summary.totals.protectedIdr} masked={masked} />],
                    ["Goal-allocated", <AnimatedMoney key="alloc" valueIdr={data.cash.allocatedIdr} masked={masked} />],
                    ["Unallocated", <AnimatedMoney key="unalloc" valueIdr={data.cash.unallocatedIdr} masked={masked} />],
                    ["Spendable", <AnimatedMoney key="spend" valueIdr={summary.totals.spendableIdr} masked={masked} />],
                    ["Saving rate", summary.savingRate === null ? "—" : `${summary.savingRate}%`],
                  ]}
                />
              </Surface>

              <SkeletonBoundary componentKey="emergency" status="ready">
                {emergency ? (
                  <GoalCard goal={emergency} on={summary.on} />
                ) : (
                  <Surface className="grid gap-3">
                    <h2 className="serif text-2xl text-[var(--ink)]">Emergency fund</h2>
                    <p className="sub">Track your essential-expense coverage months from protected funds.</p>
                    <ActionButton variant="primary" className="justify-self-start" onClick={() => setEditing(suggestion("emergency"))}>
                      Set up emergency fund
                    </ActionButton>
                  </Surface>
                )}
              </SkeletonBoundary>

              <SkeletonBoundary componentKey="goals" status="ready">
                {active.length > 0 && (
                  <section className="grid gap-2.5" aria-label="Active goals">
                    <div className="flex items-baseline justify-between">
                      <h2 className="serif text-[26px] text-[var(--ink)]">Active goals</h2>
                      <Link href="/wealth?tab=goals" className="text-xs font-semibold text-[var(--ice)] underline underline-offset-2">
                        Manage all
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {active.map((g) => (
                        <GoalCard key={g.id} goal={g} on={summary.on} />
                      ))}
                    </div>
                  </section>
                )}
              </SkeletonBoundary>
            </>
          )}

          {tab === "goals" && (
            <>
              <div className="flex flex-wrap gap-2">
                <ActionButton variant="primary" onClick={() => setEditing(newGoal)}>
                  Create goal
                </ActionButton>
                {!emergency && (
                  <ActionButton variant="secondary" onClick={() => setEditing(suggestion("emergency"))}>
                    Set up emergency fund
                  </ActionButton>
                )}
                {!primary && (
                  <ActionButton variant="secondary" onClick={() => setEditing(suggestion("wealth"))}>
                    Set up primary target
                  </ActionButton>
                )}
              </div>
              {!available.length && (
                <EmptyCard
                  title="No goals yet"
                  description="Create a goal to allocate funds and track milestone progress."
                />
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {available.map((g) => (
                  <GoalCard key={g.id} goal={g} on={summary.on} />
                ))}
              </div>
              {data.goals.some((g) => g.status === "archived") && (
                <details className="grid gap-2">
                  <summary className="sub cursor-pointer">Archived goals</summary>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {data.goals
                      .filter((g) => g.status === "archived")
                      .map((g) => (
                        <GoalCard key={g.id} goal={g} on={summary.on} />
                      ))}
                  </div>
                </details>
              )}
            </>
          )}

          {tab === "portfolio" && (
            <EmptyCard
              title="Investment portfolio"
              description="Investment return and valuation tracking (M7) is not enabled yet. Current investment wallets remain counted at carrying value in Net Worth."
            />
          )}

          {tab === "projection" && (
            <Projection data={data} settings={settings} primary={primary} action={action} masked={masked} />
          )}
        </>
      )}

      {editing && <GoalForm goal={editing} wallets={data.budget.wallets} action={action} close={close} />}
    </div>
  );
}

type Wallets = Wealth["budget"]["wallets"];

function Input({
  name,
  label,
  value,
  type = "text",
  required = false,
}: {
  name: string;
  label: string;
  value?: string | number | null;
  type?: string;
  required?: boolean;
}) {
  return (
    <Field id={name} label={label}>
      <input
        className="b-input"
        id={name}
        name={name}
        type={type}
        defaultValue={value ?? ""}
        required={required}
        inputMode={name.endsWith("Idr") ? "numeric" : undefined}
      />
    </Field>
  );
}

function GoalForm({
  goal,
  wallets,
  action,
  close,
}: {
  goal: Goal | GoalDraft;
  wallets: Wallets;
  action: Action;
  close: () => void;
}) {
  const editing = "id" in goal;
  const [kind, setKind] = useState(goal.kind);
  const [metric, setMetric] = useState(goal.measurement);
  const [formula, setFormula] = useState(goal.formula);
  const eligible = wallets.filter((w) => !w.archivedAt && w.type !== "INVESTMENT" && w.type !== "LIABILITY");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const value = (key: string) => fieldText(f, key);
    const parsed = goalDraft.safeParse({
      name: value("name"),
      description: value("description"),
      kind,
      measurement: metric,
      targetIdr: formula && kind === "emergency" ? goal.targetIdr : value("targetIdr"),
      contributionIdr: value("contributionIdr"),
      targetDate: value("targetDate") || undefined,
      priority: Number(value("priority")),
      essentialIdr: value("essentialIdr") || undefined,
      coverageMonths: value("coverageMonths") ? Number(value("coverageMonths")) : undefined,
      formula: kind === "emergency" && formula,
      primary: f.has("primary"),
      includeEmergency: metric === "funded" || f.has("includeEmergency"),
      walletIds: f.getAll("walletIds").map(String),
      dedicatedWalletId: value("dedicatedWalletId") || undefined,
      milestones: value("milestones")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    });
    if (!parsed.success) {
      action.setError("Check the target, wallet selection, and whole IDR amounts.");
      return;
    }
    if (await action.run(editing ? `/api/goals/${goal.id}` : "/api/goals", editing ? "PATCH" : "POST", { goal: parsed.data })) {
      close();
      action.saved("Goal saved.");
    }
  }

  return (
    <BottomSheet open title={editing ? "Edit goal" : "Create goal"} busy={action.pending} onClose={close}>
      <form className="grid gap-4" onSubmit={save}>
        <Input name="name" label="Goal name" value={goal.name} required />
        <Input name="description" label="Description" value={goal.description} />
        <Field id="kind" label="Goal type">
          <select
            id="kind"
            className="b-input"
            value={kind}
            disabled={editing}
            onChange={(e) => {
              const next = e.target.value as Goal["kind"];
              setKind(next);
              setMetric(next === "wealth" ? "net_worth" : "funded");
            }}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {kindLabel[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="metric" label="Measurement basis">
          <select
            id="metric"
            className="b-input"
            value={metric}
            disabled={editing || kind === "emergency" || kind === "purchase"}
            onChange={(e) => setMetric(e.target.value as Goal["measurement"])}
          >
            {measurements
              .filter((m) => kind !== "wealth" || m !== "funded")
              .map((m) => (
                <option key={m} value={m}>
                  {measureLabel[m]}
                </option>
              ))}
          </select>
        </Field>
        {kind === "emergency" && (
          <>
            <Input name="essentialIdr" label="Essential monthly expenses (Rp)" value={goal.essentialIdr} />
            <Input name="coverageMonths" label="Target coverage (months)" type="number" value={goal.coverageMonths} />
            <label className="ledger-check">
              <input type="checkbox" checked={formula} onChange={(e) => setFormula(e.target.checked)} />
              Calculate target from essential expenses × months
            </label>
          </>
        )}
        {!(kind === "emergency" && formula) && <Input name="targetIdr" label="Target amount (Rp)" value={goal.targetIdr} required />}
        <Input name="targetDate" label="Target date" type="date" value={goal.targetDate} />
        <Input name="contributionIdr" label="Planned monthly contribution (Rp)" value={goal.contributionIdr} required />
        <Input name="priority" label="Priority (1 highest, 5 lowest)" type="number" value={goal.priority} required />
        {metric !== "funded" && (
          <>
            <label className="ledger-check">
              <input type="checkbox" name="primary" defaultChecked={goal.primary} />
              Primary wealth target
            </label>
            <label className="ledger-check">
              <input type="checkbox" name="includeEmergency" defaultChecked={goal.includeEmergency} />
              Include emergency fund
            </label>
          </>
        )}
        {(metric === "funded" || metric === "savings") && (
          <fieldset className="field">
            <legend className="field-label">Eligible wallets (optional)</legend>
            {eligible.map((w) => (
              <label className="ledger-check" key={w.id}>
                <input type="checkbox" name="walletIds" value={w.id} defaultChecked={goal.walletIds.includes(w.id)} />
                {w.name}
              </label>
            ))}
          </fieldset>
        )}
        {metric === "funded" && (
          <Field id="dedicatedWalletId" label="Dedicated protected wallet for transfers (optional)">
            {editing && goal.dedicatedWalletId && (
              <input type="hidden" name="dedicatedWalletId" value={goal.dedicatedWalletId} />
            )}
            <select
              id="dedicatedWalletId"
              name="dedicatedWalletId"
              className="b-input"
              defaultValue={goal.dedicatedWalletId ?? ""}
              disabled={editing}
            >
              <option value="">No dedicated wallet</option>
              {eligible
                .filter((w) => w.protected)
                .map((w) => (
                  <option value={w.id} key={w.id}>
                    {w.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        <Input name="milestones" label="Milestones in IDR (comma-separated)" value={goal.milestones.join(", ")} />
        <Feedback text={action.error} error />
        <FormFooter close={close} pending={action.pending} label="Save goal" />
      </form>
    </BottomSheet>
  );
}

type Move = "allocate" | "release" | "contribute";

function GoalDetail({
  goal,
  data,
  action,
  edit,
}: {
  goal: Goal;
  data: Wealth;
  action: Action;
  edit: () => void;
}) {
  const { masked } = usePrivacy();
  const [step, setStep] = useState<Move | "archive">();
  const [more, setMore] = useState<GoalHistory[]>([]);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const metrics = goalMetrics(goal);
  const estimate = goalEstimate(goal, data.budget.on);
  const funded = goal.measurement === "funded";
  const isArchived = goal.status === "archived";
  const history = [...data.history, ...more.filter((item) => !data.history.some((row) => row.id === item.id))];
  const gap = goal.claims.reduce((sum, c) => sum + BigInt(c.claimedIdr) - BigInt(c.fundedIdr), 0n);
  const clear = () => {
    setStep(undefined);
    action.setError(undefined);
  };
  const path = `/api/goals/${goal.id}`;
  const moveLabel: Record<Move, string> = {
    allocate: "Allocate funds",
    release: "Release allocation",
    contribute: "Transfer contribution",
  };

  async function change(state: string) {
    if (await action.run(path, "PATCH", { action: state })) {
      clear();
      action.saved("Goal status updated.");
    }
  }

  async function move(event: FormEvent<HTMLFormElement>, kind: Move) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const draft = funding.safeParse({
      action: kind,
      walletId: fieldText(f, "walletId"),
      amountIdr: fieldText(f, "amountIdr"),
    });
    if (!draft.success) {
      action.setError("Check the wallet and whole IDR amount.");
      return;
    }
    if (await action.run(path + "/contributions", "POST", draft.data)) {
      clear();
      action.saved("Goal funds updated.");
    }
  }

  async function loadMore() {
    const last = history.at(-1);
    if (!last) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({ before: last.day, beforeId: last.id });
      const response = await fetch(path + "?" + q, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const { data: page } = (await response.json()) as { data: { history: GoalHistory[]; next: object | null } };
      setMore((list) => [...list, ...page.history]);
      setDone(!page.next);
    } catch {
      action.setError("Could not load contribution history.");
    } finally {
      setLoading(false);
    }
  }

  const wallets = data.budget.wallets.filter(
    (w) =>
      !w.archivedAt &&
      w.type !== "LIABILITY" &&
      w.type !== "INVESTMENT" &&
      (step === "contribute"
        ? w.id !== goal.dedicatedWalletId
        : step === "release"
          ? goal.claims.some((c) => c.walletId === w.id)
          : !goal.walletIds.length || goal.walletIds.includes(w.id)),
  );

  return (
    <div className="grid gap-4">
      <Surface className="grid gap-2.5">
        <p className="eyebrow">
          {kindLabel[goal.kind]} · {statusLabel[goal.status]}
        </p>
        <h2 className="serif text-3xl text-[var(--ink)]">{goal.name}</h2>
        <p className="serif text-[42px] leading-none text-[var(--ink)]">
          <AnimatedMoney valueIdr={goal.progressIdr} masked={masked} />
        </p>
        <GoalProgressBar goal={goal} masked={masked} />
        {goal.description && <p className="sub">{goal.description}</p>}
      </Surface>

      <Surface className="grid gap-3">
        <h3 className="serif text-2xl text-[var(--ink)]">Goal details</h3>
        <Tiles
          entries={[
            ["Target", <AnimatedMoney key="t" valueIdr={goal.targetIdr} masked={masked} />],
            ["Remaining", <AnimatedMoney key="r" valueIdr={metrics.remainingIdr} masked={masked} />],
            ["Priority", goal.priority],
            ["Target date", goal.targetDate ? showDate(goal.targetDate) : "—"],
            ["Planned / month", <AnimatedMoney key="c" valueIdr={goal.contributionIdr} masked={masked} />],
            [
              "Estimated completion",
              goal.completedAt ? showDate(goal.completedAt) : estimate.completion ? showDate(estimate.completion) : "—",
            ],
            [
              "Required / month",
              estimate.requiredMonthlyIdr === null ? "—" : <AnimatedMoney key="req" valueIdr={estimate.requiredMonthlyIdr} masked={masked} />,
            ],
            [
              "Deadline shortfall",
              estimate.shortfallIdr === null ? "—" : <AnimatedMoney key="sf" valueIdr={estimate.shortfallIdr} masked={masked} />,
            ],
          ]}
        />
        {gap > 0n && !isArchived && (
          <p className="form-note" role="status">
            Wallet balances are short by {masked ? "Rp••••" : money(gap.toString(), "en-GB")} to fully fund all
            allocations for this goal.
          </p>
        )}
      </Surface>

      {goal.kind === "emergency" && (
        <Surface className="grid gap-3">
          <h3 className="serif text-2xl text-[var(--ink)]">Emergency coverage</h3>
          <Tiles
            entries={[
              ["Essential / month", goal.essentialIdr ? <AnimatedMoney key="e" valueIdr={goal.essentialIdr} masked={masked} /> : "—"],
              ["Actual coverage", metrics.coverage ? `${metrics.coverage} months` : "—"],
              ["Target coverage", goal.coverageMonths ? `${goal.coverageMonths} months` : "—"],
              ["Basis", goal.formula ? "Essential × months" : "Custom amount"],
            ]}
          />
        </Surface>
      )}

      {goal.milestones.length > 0 && (
        <Surface className="grid gap-1">
          <h3 className="serif text-2xl text-[var(--ink)]">Milestones</h3>
          {goal.milestones.map((amount) => (
            <div className="row" key={amount}>
              <b className="num flex-1">{masked ? "Rp••••" : money(amount, "en-GB")}</b>
              <span className="sub">
                {goal.reached[amount] ? `Reached ${showDate(goal.reached[amount])}` : "Upcoming"}
              </span>
            </div>
          ))}
        </Surface>
      )}

      {!isArchived && (
        <div className="flex flex-wrap gap-2">
          {funded && goal.status === "active" && (
            <>
              <ActionButton variant="primary" onClick={() => setStep("allocate")}>
                Allocate funds
              </ActionButton>
              {goal.dedicatedWalletId && (
                <ActionButton variant="secondary" onClick={() => setStep("contribute")}>
                  Transfer contribution
                </ActionButton>
              )}
            </>
          )}
          {funded && goal.claims.length > 0 && (
            <ActionButton variant="secondary" onClick={() => setStep("release")}>
              Release allocation
            </ActionButton>
          )}
          <ActionButton variant="ghost" onClick={edit}>
            Edit goal
          </ActionButton>
          {goal.status === "active" ? (
            <ActionButton variant="ghost" disabled={action.pending} onClick={() => void change("pause")}>
              Pause
            </ActionButton>
          ) : (
            <ActionButton variant="ghost" disabled={action.pending} onClick={() => void change("resume")}>
              Resume
            </ActionButton>
          )}
          {goal.status !== "completed" && (
            <ActionButton
              variant="secondary"
              disabled={action.pending || !metrics.reached}
              onClick={() => void change("complete")}
            >
              Mark completed
            </ActionButton>
          )}
          <ActionButton variant="danger" onClick={() => setStep("archive")}>
            Archive goal
          </ActionButton>
        </div>
      )}

      {!step && <Feedback text={action.error} error />}

      {funded && (
        <Surface className="grid gap-2">
          <h3 className="serif text-2xl text-[var(--ink)]">Contribution history</h3>
          {!history.length && <p className="sub">No allocations or transfers recorded yet.</p>}
          {history.map((item) => (
            <div className="row" key={item.id}>
              <span className="row-copy">
                <b>{item.walletName}</b>
                <small>
                  {showDate(item.day)} ·{" "}
                  {item.transactionId ? "Ledger transfer" : BigInt(item.amountIdr) < 0n ? "Release" : "Allocation"}
                </small>
              </span>
              <span className="num text-right text-sm font-semibold">
                {masked ? "Rp••••" : money(item.effectiveIdr, "en-GB")}
              </span>
            </div>
          ))}
          {!done && history.length >= 25 && (
            <ActionButton variant="ghost" disabled={loading} onClick={() => void loadMore()}>
              {loading ? "Loading…" : "Load more"}
            </ActionButton>
          )}
        </Surface>
      )}

      <BottomSheet open={step === "archive"} title="Archive goal?" busy={action.pending} onClose={clear}>
        <div className="grid gap-4">
          <p className="sub">
            Allocated cash claims will be released. Wallet balances and contribution history remain preserved.
          </p>
          <Feedback text={action.error} error />
          <ActionButton variant="danger" pending={action.pending} onClick={() => void change("archive")}>
            {action.pending ? "Updating…" : "Archive goal"}
          </ActionButton>
        </div>
      </BottomSheet>

      <BottomSheet
        open={Boolean(step && step !== "archive")}
        title={step && step !== "archive" ? moveLabel[step] : ""}
        busy={action.pending}
        onClose={clear}
      >
        {step && step !== "archive" && (
          <form className="grid gap-4" onSubmit={(e) => void move(e, step)}>
            <p className="sub">
              {step === "allocate"
                ? "Funds stay in the selected wallet and are protected for this goal."
                : step === "release"
                  ? "Wallet balance stays unchanged; funds return to spendable cash unless the wallet is protected."
                  : "Posts a ledger transfer into this goal’s dedicated protected wallet."}
            </p>
            <Field id="walletId" label="Wallet">
              <select className="b-input" id="walletId" name="walletId" required>
                <option value="">Choose wallet</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ·{" "}
                    {money(
                      step === "release"
                        ? goal.claims.find((c) => c.walletId === w.id)?.claimedIdr ?? "0"
                        : w.allocatableIdr ?? w.balanceIdr,
                      "en-GB",
                    )}
                  </option>
                ))}
              </select>
            </Field>
            <Input name="amountIdr" label="Amount (Rp)" required />
            <Feedback text={action.error} error />
            <FormFooter close={clear} pending={action.pending} label={moveLabel[step]} />
          </form>
        )}
      </BottomSheet>
    </div>
  );
}

function Projection({
  data,
  settings,
  primary,
  action,
  masked,
}: {
  data: Wealth;
  settings: Settings;
  primary?: Goal;
  action: Action;
  masked: boolean;
}) {
  const saved = data.projection;
  const planned: ProjectionInput = saved
    ? { ...saved, plannedIdr: saved.plannedIdr ?? undefined }
    : {
        ...blankProjection,
        salaryIdr: settings.salaryIdr,
        livingIdr: settings.livingBudgetIdr,
        bonusIdr: settings.maximumBonusIdr,
        bonusFrequency: settings.bonusFrequency,
      };
  const [form, setForm] = useState(false);
  const [on, setOn] = useState(primary?.targetDate ?? "");
  const [useCustom, setUseCustom] = useState(false);
  const [target, setTarget] = useState(primary?.targetIdr ?? settings.wealthTargetIdr);
  const [initial, setInitial] = useState(primary?.progressIdr ?? data.budget.totals.netWorthIdr);
  const targetCheck = goalDraft.shape.targetIdr.safeParse(target);
  const initialCheck = /^-?\d{1,30}$/.test(initial);
  const starting = useCustom && initialCheck ? initial : primary?.progressIdr ?? data.budget.totals.netWorthIdr;
  const result = projectWealth(
    data.budget.on,
    starting,
    targetCheck.success ? targetCheck.data : primary?.targetIdr ?? settings.wealthTargetIdr,
    on || null,
    planned,
  );
  const scenarioModes = { conservative: "Conservative", expected: "Expected", custom: "Custom" };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const value = (key: string) => fieldText(f, key);
    const parsed = projectionInput.safeParse({
      mode: value("mode"),
      salaryIdr: value("salaryIdr"),
      livingIdr: value("livingIdr"),
      extraIncomeIdr: value("extraIncomeIdr"),
      extraExpensesIdr: value("extraExpensesIdr"),
      bonusIdr: value("bonusIdr"),
      plannedIdr: value("plannedIdr") || undefined,
      bonusFrequency: Number(value("bonusFrequency")),
      bonusMonths: value("bonusMonths")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
        .map(Number),
    });
    if (!parsed.success) {
      action.setError("Check the amounts and bonus months (1–12).");
      return;
    }
    if (await action.run("/api/wealth/projection", "PATCH", parsed.data)) {
      setForm(false);
      action.saved("Projection assumptions saved.");
    }
  }
  const close = () => {
    setForm(false);
    action.setError(undefined);
  };

  return (
    <div className="grid gap-4">
      <Surface className="grid gap-2">
        <p className="eyebrow">Estimate · {scenarioModes[planned.mode]}</p>
        <h2 className="serif text-2xl text-[var(--ink)]">Year-end projection</h2>
        <p className="serif text-[42px] leading-none text-[var(--ice)]">
          <AnimatedMoney valueIdr={result.yearEndIdr} masked={masked} />
        </p>
        <p className="sub">Deterministic monthly cash-flow estimate assuming 0% investment return. Projection only, not a guarantee.</p>
      </Surface>

      <Surface className="grid gap-3">
        <h2 className="serif text-2xl text-[var(--ink)]">Projection parameters</h2>
        <p className="sub">
          Actual {primary ? measureLabel[primary.measurement].toLowerCase() : "net worth"}:{" "}
          <AnimatedMoney valueIdr={primary?.progressIdr ?? data.budget.totals.netWorthIdr} masked={masked} />
        </p>
        <label className="ledger-check">
          <input type="checkbox" checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} />
          Use a custom starting balance for this estimate
        </label>
        {useCustom && (
          <Field id="projection-initial" label="Simulated starting balance (Rp)" error={!initialCheck ? "Enter whole IDR." : undefined}>
            <input className="b-input" id="projection-initial" value={initial} onChange={(e) => setInitial(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="projection-target" label="Target amount (Rp)" error={!targetCheck.success ? "Enter a positive amount." : undefined}>
            <input className="b-input" id="projection-target" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field id="projection-deadline" label="Target date">
            <input className="b-input" id="projection-deadline" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
          </Field>
        </div>

        <Tiles
          entries={[
            ["Regular contribution", <AnimatedMoney key="reg" valueIdr={result.regularIdr} masked={masked} />],
            ["12-month bonuses", <AnimatedMoney key="bon" valueIdr={result.annualBonusIdr} masked={masked} />],
            ["12-month savings", <AnimatedMoney key="ann" valueIdr={result.annualIdr} masked={masked} />],
            ["Monthly average", <AnimatedMoney key="avg" valueIdr={result.averageIdr} masked={masked} />],
            ["Estimated completion", result.completion ? showDate(result.completion) : "Not within 50 years"],
            ["Required / month", result.requiredMonthlyIdr === null ? "—" : <AnimatedMoney key="req" valueIdr={result.requiredMonthlyIdr} masked={masked} />],
          ]}
        />
        <ActionButton variant="primary" className="justify-self-start" onClick={() => setForm(true)}>
          Edit projection assumptions
        </ActionButton>
      </Surface>

      <Surface>
        <details>
          <summary className="sub cursor-pointer">Monthly projection breakdown</summary>
          <div className="finance-table mt-2">
            <table>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Income</th>
                  <th scope="col">Contribution</th>
                  <th scope="col">Projected</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.day}>
                    <th scope="row">{row.day.slice(0, 7)}</th>
                    <td className="num">{masked ? "Rp••••" : money(row.incomeIdr, "en-GB")}</td>
                    <td className="num">{masked ? "Rp••••" : money(row.contributionIdr, "en-GB")}</td>
                    <td className="num">{masked ? "Rp••••" : money(row.projectedIdr, "en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Surface>

      <BottomSheet open={form} title="Projection assumptions" busy={action.pending} onClose={close}>
        <form className="grid gap-4" onSubmit={submit}>
          <Field id="mode" label="Scenario mode">
            <select className="b-input" id="mode" name="mode" defaultValue={planned.mode}>
              {Object.entries(scenarioModes).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Input name="salaryIdr" label="Monthly salary (Rp)" value={planned.salaryIdr} required />
          <Input name="livingIdr" label="Living budget including transport (Rp)" value={planned.livingIdr} required />
          <Input name="extraIncomeIdr" label="Recurring extra income (Rp)" value={planned.extraIncomeIdr} required />
          <Input name="extraExpensesIdr" label="Additional expenses (Rp)" value={planned.extraExpensesIdr} required />
          <Input name="plannedIdr" label="Planned regular savings override (Rp, optional)" value={planned.plannedIdr} />
          <Input name="bonusIdr" label="Bonus per payout (Rp)" value={planned.bonusIdr} required />
          <Input name="bonusFrequency" label="Bonuses per year" type="number" value={planned.bonusFrequency} required />
          <Input name="bonusMonths" label="Explicit bonus months (1–12, comma-separated)" value={planned.bonusMonths.join(", ")} />
          <p className="sub">Explicit months override frequency. Conservative mode excludes bonuses.</p>
          <Feedback text={action.error} error />
          <FormFooter close={close} pending={action.pending} label="Save assumptions" />
        </form>
      </BottomSheet>
    </div>
  );
}
