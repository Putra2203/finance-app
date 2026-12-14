"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Check, ChevronRight, Smartphone, X } from "lucide-react";
import { Field } from "@/components/ui/primitives";
import { ActionButton, Surface } from "@/components/ui/wallet-primitives";
import { EmptyCard, SkeletonBoundary } from "@/lib/loading/skeleton";
import { Feedback, fieldText } from "@/modules/ledger/activity/interaction";
import { dateLabel } from "@/modules/ledger/domain/presentation";
import { iOS, pushCapable, standalone } from "@/modules/pwa/browser";
import { categories, noticeText, settings, type Category, type Device, type Notice, type Preferences } from "../contracts";
import { enrollDevice, noticesChanged, readDevices, removeDevice } from "./browser";

type Page = { items: Notice[]; next: { before: string; beforeId: string } | null };

const categoryLabels: Record<Category, string> = {
  transaction: "Transactions",
  budget: "Budget",
  goal: "Goals",
  sync: "Gmail Sync",
  system: "System",
};

export function NotificationCenter({ timezone, initial }: { timezone: string; initial: Page }) {
  const [filter, setFilter] = useState<Category | "all">("all");
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(initial);
  const [count, setCount] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function fetchPage(category: Category | "all", unseen: boolean, cursor?: Page["next"]) {
    setBusy(true);
    setError(undefined);
    try {
      const params = new URLSearchParams();
      if (category !== "all") params.set("category", category);
      if (unseen) params.set("unread", "true");
      if (cursor) {
        params.set("before", cursor.before);
        params.set("beforeId", cursor.beforeId);
      }
      const response = await fetch("/api/notifications?" + params, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const { data } = (await response.json()) as { data: Page };
      setPage((current) => ({
        items: cursor ? [...current.items, ...data.items] : data.items,
        next: data.next,
      }));
    } catch {
      setError("Could not load notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    const load = () =>
      void fetch("/api/notifications?count=true", { cache: "no-store" })
        .then(async (response) => {
          if (response.ok && active) {
            const { data } = await response.json();
            setCount(data.unread);
          }
        })
        .catch(() => undefined);
    load();
    window.addEventListener("compound-notices-changed", load);
    return () => {
      active = false;
      window.removeEventListener("compound-notices-changed", load);
    };
  }, []);

  async function mark(action: "read" | "unread" | "archive" | "read_all", id?: string) {
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch(id ? `/api/notifications/${id}` : "/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) throw new Error();
      noticesChanged();
      await fetchPage(filter, unread);
    } catch {
      setError("Could not update notification status. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="sub" aria-live="polite">
          {count ? `${count} unread` : "All caught up"}
        </p>
        <div className="flex flex-wrap gap-2">
          <ActionButton variant="secondary" disabled={busy || !count} onClick={() => void mark("read_all")}>
            <Check size={15} aria-hidden="true" />
            Mark all read
          </ActionButton>
          <Link className="b-btn" data-variant="ghost" href="/notifications?view=settings">
            Preferences
          </Link>
        </div>
      </div>

      <div className="ledger-chips" role="group" aria-label="Notification categories">
        {(["all", ...categories] as const).map((key) => (
          <button
            key={key}
            type="button"
            className="ledger-chip"
            disabled={busy}
            aria-current={filter === key ? "true" : undefined}
            onClick={() => {
              setFilter(key);
              void fetchPage(key, unread);
            }}
          >
            {key === "all" ? "All" : categoryLabels[key]}
          </button>
        ))}
        <button
          type="button"
          className="ledger-chip"
          disabled={busy}
          aria-current={unread ? "true" : undefined}
          onClick={() => {
            setUnread(!unread);
            void fetchPage(filter, !unread);
          }}
        >
          Unread{count !== undefined ? ` · ${count}` : ""}
        </button>
      </div>

      <Feedback text={error} error />

      <SkeletonBoundary
        componentKey="notifications"
        status={busy && !page.items.length ? "pending" : !page.items.length ? "empty" : "ready"}
      >
        <ul className="grid list-none gap-2.5 p-0">
          {page.items.map((item) => {
            const isUnread = !item.readAt;
            return (
              <li
                key={item.id}
                className={`flex items-center gap-1 rounded-[20px] p-1.5 shadow-[inset_0_0_0_1px_var(--line)] ${
                  isUnread
                    ? "bg-[rgba(182,164,255,0.09)] shadow-[inset_0_0_0_1px_rgba(182,164,255,0.3)]"
                    : "bg-[rgba(255,240,220,0.04)]"
                }`}
              >
                <Link
                  href={`/notifications/open/${item.id}`}
                  prefetch={false}
                  className="flex min-w-0 flex-1 items-start gap-2.5 p-2.5"
                >
                  <i
                    className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${
                      isUnread ? "bg-[var(--lav)]" : "shadow-[inset_0_0_0_1.5px_rgba(255,240,220,0.25)]"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <b className="block text-[14.5px] font-semibold text-[var(--ink)]">
                      {noticeText(item, true)}
                    </b>
                    <small className="mt-0.5 block text-xs text-[var(--mute)]">
                      {categoryLabels[item.category]} · {dateLabel(item.createdAt, timezone)}
                    </small>
                  </span>
                  <ChevronRight size={17} className="mt-1 shrink-0 text-[var(--mute)]" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="b-btn text-xs"
                  data-variant="ghost"
                  disabled={busy}
                  onClick={() => void mark(item.readAt ? "unread" : "read", item.id)}
                >
                  {item.readAt ? "Mark unread" : "Mark read"}
                </button>
                <button
                  type="button"
                  className="b-rnd"
                  data-ghost="true"
                  disabled={busy}
                  aria-label="Archive notification"
                  onClick={() => void mark("archive", item.id)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </SkeletonBoundary>

      {page.next && (
        <ActionButton variant="ghost" disabled={busy} onClick={() => void fetchPage(filter, unread, page.next)}>
          {busy ? "Loading…" : "Load more notifications"}
        </ActionButton>
      )}
    </div>
  );
}

const time = (value: number | null) =>
  value === null ? "" : `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
const minutes = (value: string) => (value ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5)) : null);

export function NotificationSettings({ initial }: { initial: Preferences }) {
  const [preferences, setPreferences] = useState(initial);
  const [devices, setDevices] = useState<Device[]>([]);
  const [key, setKey] = useState<string | null>();
  const [permission, setPermission] = useState<NotificationPermission>();
  const [support, setSupport] = useState({ supported: false, needsInstall: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  function refresh() {
    void readDevices()
      .then((data) => {
        setDevices(data.devices);
        setKey(data.publicKey);
      })
      .catch(() => setError("Device list is unavailable right now."));
  }

  useEffect(() => {
    let active = true;
    const check = () => {
      setSupport({ supported: pushCapable(), needsInstall: iOS() && !standalone() });
      setPermission("Notification" in window ? Notification.permission : undefined);
      void readDevices()
        .then((data) => {
          if (active) {
            setDevices(data.devices);
            setKey(data.publicKey);
          }
        })
        .catch(() => {
          if (active) setError("Device list is unavailable right now.");
        });
    };
    check();
    window.addEventListener("focus", check);
    return () => {
      active = false;
      window.removeEventListener("focus", check);
    };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const checked = settings.safeParse({
      enabled: form.has("enabled"),
      detailed: form.has("detailed"),
      categories: Object.fromEntries(categories.map((cat) => [cat, form.has(cat)])),
      quietStart: minutes(fieldText(form, "quietStart")),
      quietEnd: minutes(fieldText(form, "quietEnd")),
      timezone: fieldText(form, "timezone"),
      cooldownMinutes: Number(fieldText(form, "cooldown")),
    });
    if (!checked.success) {
      setError("Check the timezone, quiet hours, and sync alert cooldown.");
      return;
    }
    setBusy(true);
    setSuccess(undefined);
    setError(undefined);
    try {
      const response = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(checked.data),
      });
      if (!response.ok) throw new Error();
      setPreferences(checked.data);
      setSuccess("Notification preferences saved.");
    } catch {
      setError("Could not save preferences. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function enroll() {
    if (!key || !pushCapable() || Notification.permission === "denied") return;
    setBusy(true);
    setError(undefined);
    setSuccess(undefined);
    try {
      const nextPermission = await enrollDevice(key);
      setPermission(nextPermission);
      if (nextPermission === "granted") {
        setSuccess("This device is enrolled for Web Push.");
        refresh();
      }
    } catch {
      setError("Could not enroll this device. Check connectivity and browser permissions.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(device: Device) {
    setBusy(true);
    setError(undefined);
    try {
      await removeDevice(device.id, Boolean(device.current));
      setSuccess("Device removed.");
      refresh();
    } catch {
      setError("Could not remove device.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <Link className="b-btn justify-self-start" data-variant="ghost" href="/notifications">
        Back to Notifications
      </Link>
      <Feedback text={error} error />
      <Feedback text={success} />

      <Surface className="grid gap-3">
        <h2 className="serif text-2xl text-[var(--ink)]">Web Push devices</h2>
        {support.needsInstall ? (
          <p className="form-note">
            On iPhone, install Compound via Share → Add to Home Screen, then launch it from the icon to enable push.
          </p>
        ) : !support.supported ? (
          <p className="form-note">Web Push is not supported in this browser context. In-app history remains available.</p>
        ) : null}
        {permission === "denied" && (
          <p className="form-note">
            Permission denied. Update notifications for Compound in iPhone Settings → Notifications or your browser site settings.
          </p>
        )}
        {key === null && <p className="form-note">Web Push awaits server VAPID configuration.</p>}
        <ActionButton
          variant="primary"
          className="justify-self-start"
          pending={busy}
          disabled={!support.supported || permission === "denied" || !key}
          onClick={() => void enroll()}
        >
          <Smartphone size={17} aria-hidden="true" />
          {devices.some((device) => device.current && device.active)
            ? "Refresh this device"
            : "Enable push on this device"}
        </ActionButton>
        {devices.length === 0 && (
          <EmptyCard title="No push devices enrolled" description="Enable push above to receive alerts on this device." />
        )}
        {devices.map((device) => (
          <div className="row" key={device.id}>
            <span className="row-copy">
              <b>{device.current ? "This device" : "Other device"}</b>
              <small>
                {device.active ? "Active" : "Inactive"} · {dateLabel(device.lastSeenAt, preferences.timezone)}
              </small>
            </span>
            <ActionButton variant="ghost" disabled={busy} onClick={() => void remove(device)}>
              Remove
            </ActionButton>
          </div>
        ))}
      </Surface>

      <Surface>
        <form className="grid gap-4 notification-preferences" onSubmit={save}>
          <h2 className="serif text-2xl text-[var(--ink)]">Push preferences</h2>
          <label className="ledger-check">
            <input type="checkbox" name="enabled" defaultChecked={preferences.enabled} />
            Enable push notifications
          </label>
          <fieldset className="grid gap-1">
            <legend className="eyebrow mb-1">Categories</legend>
            {categories.map((cat) => (
              <label className="ledger-check" key={cat}>
                <input type="checkbox" name={cat} defaultChecked={preferences.categories[cat]} />
                {categoryLabels[cat]}
              </label>
            ))}
          </fieldset>
          <label className="ledger-check">
            <input type="checkbox" name="detailed" defaultChecked={preferences.detailed} />
            Include IDR amounts in lock-screen previews
          </label>
          <p className="sub">
            Previews are generic by default to protect financial privacy. Enable only if you are comfortable showing amounts on your lock screen.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field id="quietStart" label="Quiet hours start">
              <input id="quietStart" name="quietStart" type="time" className="b-input" defaultValue={time(preferences.quietStart)} />
            </Field>
            <Field id="quietEnd" label="Quiet hours end">
              <input id="quietEnd" name="quietEnd" type="time" className="b-input" defaultValue={time(preferences.quietEnd)} />
            </Field>
          </div>
          <p className="sub">Push delivery pauses during quiet hours; in-app history remains available.</p>
          <Field id="push-timezone" label="Notification time zone">
            <input id="push-timezone" name="timezone" className="b-input" defaultValue={preferences.timezone} required />
          </Field>
          <Field id="push-cooldown" label="Sync failure alert cooldown (minutes)">
            <input
              id="push-cooldown"
              name="cooldown"
              className="b-input"
              type="number"
              min={15}
              max={1440}
              defaultValue={preferences.cooldownMinutes}
              required
            />
          </Field>
          <ActionButton type="submit" variant="primary" pending={busy}>
            {busy ? "Saving…" : "Save preferences"}
          </ActionButton>
        </form>
      </Surface>
    </div>
  );
}
