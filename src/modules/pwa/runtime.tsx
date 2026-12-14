"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ActionButton, Surface } from "@/components/ui/wallet-primitives";
import { iOS, standalone } from "./browser";

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const dismissed = "compound-install-dismissed";

export function PwaRuntime() {
  const [waiting, setWaiting] = useState<ServiceWorker>();
  const [activated, setActivated] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt>();
  const [offer, setOffer] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    const offerInstall = () => {
      let until = 0;
      try {
        until = Number(localStorage.getItem(dismissed) ?? 0);
      } catch {}
      if (!standalone() && Date.now() > until) setOffer(true);
    };
    const install = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
      offerInstall();
    };
    const installed = () => {
      setOffer(false);
      setPrompt(undefined);
    };
    const requestPrompt = () => window.dispatchEvent(new Event("compound-native-install-ready"));
    window.addEventListener("beforeinstallprompt", install);
    window.addEventListener("appinstalled", installed);
    window.addEventListener("compound-check-install", requestPrompt);
    window.addEventListener("online", online);
    window.addEventListener("offline", online);
    online();

    let registration: ServiceWorkerRegistration | undefined;
    let pending: ServiceWorker | null = null;
    let disposed = false;
    const change = () => {
      if (pending?.state === "activated") {
        setWaiting(undefined);
        setActivated(true);
      }
    };
    const observe = () => {
      const worker = registration?.installing;
      if (worker) {
        worker.addEventListener("statechange", () => {
          if (!disposed && worker.state === "installed" && navigator.serviceWorker.controller) {
            pending = worker;
            setWaiting(worker);
          }
        });
      }
    };
    if (window.isSecureContext && "serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((result) => {
          if (disposed) return;
          registration = result;
          if (result.waiting && navigator.serviceWorker.controller) {
            pending = result.waiting;
            setWaiting(result.waiting);
          }
          result.addEventListener("updatefound", observe);
        })
        .catch(() => undefined);
      navigator.serviceWorker.addEventListener("controllerchange", change);
    }
    return () => {
      disposed = true;
      registration?.removeEventListener("updatefound", observe);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("controllerchange", change);
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener("compound-check-install", requestPrompt);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", online);
    };
  }, []);

  useEffect(() => {
    function sync() {
      if (prompt) window.dispatchEvent(new Event("compound-install-available"));
    }
    async function open() {
      if (!prompt || standalone()) return;
      try {
        await prompt.prompt();
        await prompt.userChoice;
      } catch {}
      setPrompt(undefined);
      setOffer(false);
    }
    const ready = () => sync();
    window.addEventListener("compound-native-install-ready", ready);
    window.addEventListener("compound-native-install", open);
    sync();
    return () => {
      window.removeEventListener("compound-native-install-ready", ready);
      window.removeEventListener("compound-native-install", open);
    };
  }, [prompt]);

  function hide() {
    try {
      localStorage.setItem(dismissed, String(Date.now() + 14 * 86_400_000));
    } catch {}
    setOffer(false);
  }

  return (
    <>
      {offline && (
        <div className="pwa-offline" role="status">
          <Surface className="grid max-w-[420px] gap-3">
            <h2 className="serif text-3xl text-[var(--ink)]">You’re offline</h2>
            <p className="sub">
              Private financial data is concealed while offline. Reconnect to the internet to view your wallet
              and record transactions.
            </p>
            <ActionButton variant="primary" onClick={() => window.location.reload()}>
              Try again
            </ActionButton>
          </Surface>
        </div>
      )}
      {(waiting || activated || offer) && !offline && (
        <aside className="pwa-banner" aria-label="Application status">
          {waiting && (
            <>
              <p className="text-sm">An update to Compound is available.</p>
              <ActionButton variant="secondary" onClick={() => waiting.postMessage({ type: "ACTIVATE_UPDATE" })}>
                Prepare update
              </ActionButton>
            </>
          )}
          {activated && (
            <>
              <p className="text-sm">Update ready. Save any open work before reloading.</p>
              <ActionButton variant="primary" onClick={() => window.location.reload()}>
                Reload
              </ActionButton>
            </>
          )}
          {offer && prompt && !waiting && !activated && (
            <>
              <p className="text-sm">Install Compound on this device.</p>
              <ActionButton variant="primary" onClick={() => window.dispatchEvent(new Event("compound-native-install"))}>
                Install
              </ActionButton>
              <ActionButton variant="ghost" onClick={hide}>
                Later
              </ActionButton>
            </>
          )}
        </aside>
      )}
    </>
  );
}

export function InstallHelp({ card = true }: { card?: boolean }) {
  const [status, setStatus] = useState({ installed: false, ios: false, native: false });
  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const update = () => setStatus((prev) => ({ ...prev, installed: standalone(), ios: iOS() }));
    const available = () => setStatus((prev) => ({ ...prev, native: true }));
    const used = () => setStatus((prev) => ({ ...prev, native: false }));
    update();
    media.addEventListener("change", update);
    window.addEventListener("compound-install-available", available);
    window.addEventListener("compound-native-install", used);
    window.dispatchEvent(new Event("compound-check-install"));
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("compound-install-available", available);
      window.removeEventListener("compound-native-install", used);
    };
  }, []);

  const content = (
    <div className="grid gap-3">
      <h2 className="serif text-2xl text-[var(--ink)]">Install as app</h2>
      {status.installed ? (
        <p className="sub">Compound is running as an installed standalone app.</p>
      ) : status.ios ? (
        <ol className="grid list-decimal gap-1.5 pl-5 text-sm text-[var(--mute)]">
          <li>Open Compound in Safari on iPhone.</li>
          <li>
            Tap <b className="text-[var(--ink)]">Share</b>, then{" "}
            <b className="text-[var(--ink)]">Add to Home Screen</b>.
          </li>
          <li>Launch from the Home Screen icon for full-screen use and Web Push support.</li>
        </ol>
      ) : (
        <p className="sub">Use your browser’s Install App option to add Compound to your home screen.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {!status.installed && status.native && (
          <ActionButton variant="primary" onClick={() => window.dispatchEvent(new Event("compound-native-install"))}>
            Install Compound
          </ActionButton>
        )}
        <Link href="/notifications?view=settings" className="b-btn" data-variant="ghost">
          Notification preferences
        </Link>
      </div>
    </div>
  );
  return card ? <Surface>{content}</Surface> : content;
}
