"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { financialQueryKey } from "@/components/financial-query";
import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Check, ChevronRight, History, Mail, RefreshCw, Settings2 } from "lucide-react";
import { Field } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ActionButton, StatusPill, Surface } from "@/components/ui/wallet-primitives";
import { EmptyCard } from "@/lib/loading/skeleton";
import { ActivityTabs } from "@/modules/ledger/activity/activity-pane";
import { Feedback, FormFooter, fieldText, useLedgerAction } from "@/modules/ledger/activity/interaction";
import type { Category, Wallet } from "@/modules/ledger/domain/contracts";
import { dateLabel, money } from "@/modules/ledger/domain/presentation";
import { providerName, providers, type Health, type ReviewItem, type Run, syncConfig } from "../contracts";
import { ReviewSheet, reviewReasons } from "./review-sheet";

type Dialog = "config" | "disconnect" | ReviewItem | Run;
type SyncHealth = Health & { enabled: boolean; scheduled: boolean };

const oauthCopy: Record<string, string> = {
  connected: "Gmail connected.",
  invalid_state: "Authorization session expired. Please start again from Gmail Sync.",
  consent_declined: "Gmail consent was cancelled.",
  mailbox_changed: "Disconnect your previous mailbox before connecting a different Google account.",
  offline_access_required: "Google did not grant offline access for scheduled sync. Reconnect and approve access.",
  unavailable: "Could not save Gmail connection. Verify Google configuration and try again.",
};

const runLabels: Record<string, string> = {
  success: "Completed",
  partial: "Will continue",
  failed: "Failed",
  running: "Running",
  expired: "Reconnect required",
  interrupted: "Interrupted",
  superseded: "Superseded",
};

const runReasons: Record<string, string> = {
  rate_limit: "Google API rate limit reached.",
  network: "Connection to Google was interrupted.",
  timeout: "Sync timed out.",
  history_recovery: "Recovering Gmail history window.",
  history_catchup: "Checking recent Gmail changes.",
  page_reset: "Reloading Gmail page cursor.",
  page_pending: "More message pages remain to scan.",
  lease_expired: "Previous sync attempt stopped before completion.",
  credential_unreadable: "Stored credentials require verification.",
  reauthorize: "Gmail authorization needs to be refreshed.",
  gmail_permission: "Gmail read-only permission is unavailable for this account.",
};

const syncCopy: Record<string, string> = {
  ...runLabels,
  active: "Sync is already running.",
  throttled: "Please wait until the next allowed sync window.",
  not_connected: "Connect Gmail first.",
  no_providers: "Enable at least one provider in Sync settings.",
  expired: "Reconnect Gmail to continue syncing.",
};

export function SyncPane({
  initial,
  runs,
  queue,
  wallets,
  categories,
  timeZone,
  locale,
  oauth,
}: {
  initial: SyncHealth;
  runs: Run[];
  queue: ReviewItem[];
  wallets: Wallet[];
  categories: Category[];
  timeZone: string;
  locale: string;
  oauth?: string;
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
      void fetch("/api/gmail/status", { cache: "no-store" })
        .then(async (response) => {
          if (response.ok) {
            const { data } = (await response.json()) as { data: SyncHealth };
            setPolled({ initial, value: data });
            if (!data.running && interval) {
              clearInterval(interval);
              void queryClient.invalidateQueries({ queryKey: financialQueryKey });
              router.refresh();
            }
          }
        })
        .catch(() => undefined);
    };
    if (initial.running) interval = setInterval(poll, 3000);
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [initial, queryClient, router]);

  const items = [...queue, ...extra.filter((item) => !queue.some((base) => base.id === item.id))];
  const last = items.at(-1);
  const canPage = Boolean(cursor ?? (queue.length === 25 && extra.length === 0 && last ? last.id : ""));
  const enabled = health.enabled;
  const connected = health.state === "connected";
  const date = (at: string | null) => (at ? dateLabel(at, timeZone) : "—");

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
    if (run) action.saved(syncCopy[run.outcome] ?? "Sync status updated.");
  }
  async function disconnect() {
    const result = await action.run<{ manualRevocation: boolean }>("/api/gmail/connection", "DELETE");
    if (result) {
      close();
      action.saved(
        result.manualRevocation
          ? "Local connection removed. Please also revoke Compound access in your Google Account."
          : "Gmail disconnected.",
      );
    }
  }
  async function moreReview() {
    if (!last || loading) return;
    setLoading(true);
    action.setError(undefined);
    try {
      const response = await fetch(
        "/api/gmail/review?" +
          (cursor ?? new URLSearchParams({ before: last.createdAt, beforeId: last.id }).toString()),
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error();
      const result = (await response.json()) as { data: ReviewItem[]; nextCursor?: string };
      setExtra((current) => [...current, ...result.data]);
      setCursor(result.nextCursor ?? "");
      if (!result.data.length) action.saved("No more review items.");
    } catch {
      action.setError("Could not load review queue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-4 gmail-sync">
      <ActivityTabs tab="sync" />

      <Surface className="grid gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[rgba(156,201,232,0.14)] text-[var(--ice)]">
            <Mail size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="serif text-2xl leading-tight text-[var(--ink)]">
              {connected
                ? "Gmail connected"
                : health.state === "expired"
                  ? "Gmail access expired"
                  : "Connect Gmail"}
            </h2>
            {health.email && <p className="sub truncate">{health.email}</p>}
          </div>
          {connected && <StatusPill tone="positive">Read-only</StatusPill>}
        </div>

        {enabled ? (
          <p className="sub">
            Compound reads matching transaction emails only. Unverified formats always wait in your review queue.{" "}
            <Link className="text-[var(--ice)] underline underline-offset-2" href="/gmail/privacy">
              Gmail data policy
            </Link>
          </p>
        ) : (
          <p className="form-note">Gmail sync awaits server configuration. Manual entry remains fully available.</p>
        )}

        {health.gapFrom && (
          <p className="form-note flex items-center gap-2" role="status">
            <AlertTriangle size={15} className="text-[var(--warn)]" aria-hidden="true" />
            Re-checking Gmail history since {date(health.gapFrom)}.
          </p>
        )}
        {health.phase === "backfill" && <p className="sub">Initial import backfill is in progress.</p>}
        {health.failures > 0 && (
          <p className="form-note" role="status">
            Last sync attempt failed. Waiting for next retry window.
          </p>
        )}

        {connected && (
          <dl className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[rgba(255,240,220,0.05)] p-3 shadow-[inset_0_0_0_1px_var(--line)]">
              <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Last sync</dt>
              <dd className="mt-1 text-sm font-semibold">{date(health.lastSuccessAt)}</dd>
            </div>
            <div className="rounded-2xl bg-[rgba(255,240,220,0.05)] p-3 shadow-[inset_0_0_0_1px_var(--line)]">
              <dt className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">Next scheduled</dt>
              <dd className="mt-1 text-sm font-semibold">{health.scheduled ? date(health.nextDueAt) : "Manual only"}</dd>
            </div>
          </dl>
        )}

        <div className="flex flex-wrap gap-2">
          {!connected && health.state !== "disconnecting" && (
            <ActionButton variant="primary" disabled={!enabled || action.pending} onClick={() => void connect()}>
              <Mail size={16} aria-hidden="true" />
              {health.state === "expired" ? "Reconnect Gmail" : "Connect Gmail"}
            </ActionButton>
          )}
          {connected && (
            <ActionButton
              variant="primary"
              pending={health.running || action.pending}
              disabled={!enabled}
              onClick={() => void sync()}
            >
              <RefreshCw size={16} aria-hidden="true" />
              {health.running || action.pending ? "Syncing…" : "Sync now"}
            </ActionButton>
          )}
          {connected && (
            <ActionButton variant="secondary" disabled={!enabled || action.pending} onClick={() => void connect()}>
              Reconnect
            </ActionButton>
          )}
          <ActionButton variant="ghost" onClick={() => setDialog("config")}>
            <Settings2 size={16} aria-hidden="true" />
            Sync settings
          </ActionButton>
          {health.state !== "disconnected" && (
            <ActionButton variant="danger" disabled={action.pending} onClick={() => setDialog("disconnect")}>
              Disconnect
            </ActionButton>
          )}
        </div>

        <Feedback text={oauth === "connected" ? oauthCopy[oauth] : undefined} />
        <Feedback
          text={oauth && oauth !== "connected" && Object.hasOwn(oauthCopy, oauth) ? oauthCopy[oauth] : undefined}
          error
        />
        {!dialog && <Feedback text={action.error} error />}
        <Feedback text={action.success} />
      </Surface>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {(
          [
            ["Imported", health.counts.imported],
            ["Needs review", health.counts.review],
            ["Linked / dupes", health.counts.duplicates],
            ["Parse errors", health.counts.parseFailures],
          ] as const
        ).map(([name, count]) => (
          <div
            key={name}
            className="rounded-2xl bg-[rgba(255,240,220,0.05)] p-3 shadow-[inset_0_0_0_1px_var(--line)]"
          >
            <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--mute)]">{name}</p>
            <p className="num mt-1 text-xl font-semibold">{count}</p>
          </div>
        ))}
      </div>

      {/* Review queue rendered as parchment paper tickets */}
      <section id="review" className="grid gap-2.5" aria-label="Review queue">
        <div className="flex items-center gap-2">
          <h2 className="serif text-[26px] text-[var(--ink)]">Review queue</h2>
          {items.length > 0 && (
            <span className="rounded-[10px] bg-[var(--warn)] px-2 py-0.5 text-xs font-bold text-[#1d1407]">
              {items.length}
            </span>
          )}
        </div>

        {items.length > 0 ? (
          <ul className="grid list-none gap-2.5 p-0">
            {items.map((item) => (
              <li key={item.id} className="b-rv">
                <div className="min-w-0">
                  <b className="block truncate text-[15px]">
                    {item.details.counterparty || providerName[item.provider]}
                  </b>
                  <small className="block text-xs text-[#6d6558]">
                    {providerName[item.provider]} · {date(item.details.receivedAt ?? item.createdAt)}
                  </small>
                  <p className="mt-1 text-xs font-semibold text-[#8a5a0c]">
                    {reviewReasons[item.reason ?? ""] ?? "Needs review — not counted in balances"}
                  </p>
                </div>
                <b className="num self-start text-[15px] font-bold">
                  {item.details.amountIdr ? money(item.details.amountIdr, "en-GB") : "—"}
                </b>
                <div className="col-span-2 flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    className="b-btn b-rv-btn-pri"
                    onClick={() => setDialog(item)}
                  >
                    Review ticket
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm text-[var(--mute)]">
            <Check size={16} className="text-[var(--ice)]" aria-hidden="true" />
            <span>Review queue is clear. Unposted imports will appear here.</span>
          </p>
        )}

        {canPage && (
          <ActionButton variant="ghost" disabled={loading} onClick={() => void moreReview()}>
            {loading ? "Loading…" : "Load more review items"}
          </ActionButton>
        )}
      </section>

      <Surface className="grid gap-2">
        <h2 className="serif text-2xl text-[var(--ink)]">Providers</h2>
        {providers.map((provider) => (
          <div className="row" key={provider}>
            <span className="row-copy">
              <b>{providerName[provider]}</b>
              <small>
                {health.config.providers[provider]?.enabled
                  ? "Filter active · review-only"
                  : "Filter disabled"}
              </small>
            </span>
            <StatusPill tone="warning">Review-only</StatusPill>
          </div>
        ))}
      </Surface>

      {runs.length > 0 ? (
        <Surface className="grid gap-1">
          <h2 className="serif text-2xl text-[var(--ink)]">Sync history</h2>
          {runs.map((run) => (
            <button key={run.id} type="button" className="row text-left" onClick={() => setDialog(run)}>
              <span className="icon-well">
                <History size={17} aria-hidden="true" />
              </span>
              <span className="row-copy">
                <b>{runLabels[run.outcome] ?? "Sync"}</b>
                <small>
                  {date(run.startedAt)} · {run.imported} imported
                </small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          ))}
        </Surface>
      ) : (
        <EmptyCard
          title="No sync runs yet"
          description="Manual and scheduled sync attempts will appear here."
        />
      )}

      {dialog === "config" && (
        <ConfigSheet config={health.config} wallets={wallets} close={close} action={action} />
      )}

      <BottomSheet
        open={dialog === "disconnect"}
        title="Disconnect Gmail?"
        busy={action.pending}
        onClose={close}
      >
        <div className="grid gap-4">
          <p className="sub">
            Scheduled sync will stop and local credentials will be removed. Already-posted transactions and
            existing review items remain intact.
          </p>
          <Feedback text={action.error} error />
          <div className="flex gap-2">
            <ActionButton variant="ghost" className="flex-1" onClick={close}>
              Cancel
            </ActionButton>
            <ActionButton
              variant="danger"
              className="flex-1"
              pending={action.pending}
              onClick={() => void disconnect()}
            >
              {action.pending ? "Updating…" : "Disconnect"}
            </ActionButton>
          </div>
        </div>
      </BottomSheet>

      {dialog && typeof dialog === "object" && "provider" in dialog && (
        <ReviewSheet
          item={dialog}
          queue={items}
          timeZone={timeZone}
          locale={locale}
          wallets={wallets}
          categories={categories}
          action={action}
          close={close}
          resolved={() => setExtra((current) => current.filter((item) => item.id !== dialog.id))}
        />
      )}

      <BottomSheet
        open={Boolean(dialog && typeof dialog === "object" && !("provider" in dialog))}
        title="Sync run details"
        onClose={close}
      >
        {dialog && typeof dialog === "object" && !("provider" in dialog) && (
          <div className="grid gap-3">
            <h3 className="serif text-2xl">{runLabels[dialog.outcome] ?? "Sync"}</h3>
            <p className="sub">{date(dialog.startedAt)}</p>
            {dialog.reason && (
              <p className="text-sm">{runReasons[dialog.reason] ?? "Check connection status and try again."}</p>
            )}
            <p className="sub">
              {dialog.imported} imported · {dialog.duplicates} linked/duplicate · {dialog.review} queued for
              review · {dialog.parseFailures} parse errors
            </p>
            {dialog.outcome === "failed" && (
              <ActionButton
                variant="primary"
                disabled={action.pending || !connected}
                onClick={() => {
                  close();
                  void sync();
                }}
              >
                Try again
              </ActionButton>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

function ConfigSheet({
  config,
  wallets,
  close,
  action,
}: {
  config: Health["config"];
  wallets: Wallet[];
  close: () => void;
  action: ReturnType<typeof useLedgerAction>;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const updated = syncConfig.safeParse({
      importStart: fieldText(fields, "importStart") || undefined,
      intervalMinutes: Number(fields.get("intervalMinutes")),
      matchMinutes: Number(fields.get("matchMinutes")),
      providers: Object.fromEntries(
        providers.map((provider) => [
          provider,
          {
            enabled: fields.has(`${provider}-enabled`),
            sender: fieldText(fields, `${provider}-sender`) || undefined,
            subject: fieldText(fields, `${provider}-subject`) || undefined,
            walletId: fieldText(fields, `${provider}-wallet`) || undefined,
          },
        ]),
      ),
    });
    if (!updated.success) {
      action.setError("Check the start date, intervals, and provider filters.");
      return;
    }
    if (await action.run("/api/gmail/connection", "PATCH", updated.data)) {
      close();
      action.saved("Sync settings saved.");
    }
  }

  return (
    <BottomSheet open title="Sync settings" busy={action.pending} onClose={close}>
      <form className="grid gap-4" onSubmit={submit}>
        <Field
          id="importStart"
          label="Import start date"
          hint="Use the date of your reconciled opening balances."
        >
          <input
            id="importStart"
            name="importStart"
            type="date"
            className="b-input"
            defaultValue={config.importStart}
          />
        </Field>
        <Field id="intervalMinutes" label="Scheduled sync interval (minutes)">
          <input
            id="intervalMinutes"
            name="intervalMinutes"
            type="number"
            min={5}
            max={1440}
            required
            className="b-input"
            defaultValue={config.intervalMinutes}
          />
        </Field>
        <Field id="matchMinutes" label="Transfer match window (minutes)">
          <input
            id="matchMinutes"
            name="matchMinutes"
            type="number"
            min={1}
            max={1440}
            required
            className="b-input"
            defaultValue={config.matchMinutes}
          />
        </Field>
        {providers.map((provider) => {
          const setup = config.providers[provider];
          return (
            <fieldset key={provider} className="grid gap-3 border-t border-[var(--line)] pt-3">
              <legend className="eyebrow">{providerName[provider]}</legend>
              <label className="ledger-check">
                <input type="checkbox" defaultChecked={setup?.enabled} name={`${provider}-enabled`} />
                Enable email filter
              </label>
              <Field id={`${provider}-sender`} label="Sender address">
                <input
                  id={`${provider}-sender`}
                  name={`${provider}-sender`}
                  type="email"
                  maxLength={160}
                  defaultValue={setup?.sender}
                  className="b-input"
                />
              </Field>
              <Field id={`${provider}-subject`} label="Subject contains">
                <input
                  id={`${provider}-subject`}
                  name={`${provider}-subject`}
                  maxLength={80}
                  defaultValue={setup?.subject}
                  className="b-input"
                />
              </Field>
              <Field id={`${provider}-wallet`} label="Mapped wallet">
                <select
                  id={`${provider}-wallet`}
                  name={`${provider}-wallet`}
                  className="b-input"
                  defaultValue={setup?.walletId ?? ""}
                >
                  <option value="">Choose wallet</option>
                  {wallets
                    .filter((wallet) => !wallet.archivedAt)
                    .map((wallet) => (
                      <option key={wallet.id} value={wallet.id}>
                        {wallet.name}
                      </option>
                    ))}
                </select>
              </Field>
            </fieldset>
          );
        })}
        <Feedback text={action.error} error />
        <FormFooter close={close} pending={action.pending} label="Save settings" />
      </form>
    </BottomSheet>
  );
}
