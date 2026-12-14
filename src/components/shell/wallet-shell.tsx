"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { springs } from "@/lib/motion/tokens";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { NotificationBell } from "@/modules/notifications/client/badge";
import { WalletClaspDock, activeDestinationFor } from "./wallet-clasp-dock";
import { WalletDeskPane } from "./wallet-desk-pane";
import { usePrivacy } from "./experience-context";

export interface WalletShellProps {
  displayName: string;
  email: string;
  date: string;
  greeting: string;
  children: ReactNode;
}

export function WalletShell({
  displayName,
  date,
  greeting,
  children,
}: WalletShellProps) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const { masked, togglePrivacy } = usePrivacy();
  const glowRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  const firstName = displayName.trim().split(/\s+/)[0] || "Wallet";
  const isHome = pathname === "/home";
  const walletDetail = pathname.startsWith("/activity/wallets/");
  const goalDetail = pathname.startsWith("/wealth/goals/");
  const transactionDetail = pathname.startsWith("/activity/transactions/");
  const noticeDetail = pathname.startsWith("/notifications/open/");
  const isProfile = pathname === "/profile";

  const detailMeta = walletDetail
    ? { title: "Wallet detail", href: "/activity?tab=wallets", backLabel: "Back to Activity" }
    : goalDetail
      ? { title: "Goal detail", href: "/wealth?tab=goals", backLabel: "Back to Goals" }
      : transactionDetail
        ? { title: "Transaction", href: "/activity", backLabel: "Back to Activity" }
        : noticeDetail
          ? { title: "Notification", href: "/notifications", backLabel: "Back to Notifications" }
          : isProfile
            ? { title: "Profile", href: "/settings", backLabel: "Back to Settings" }
            : null;

  const destination = activeDestinationFor(pathname);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reducedMotion || rafRef.current || !glowRef.current) return;
    const x = e.clientX - 320;
    const y = e.clientY - 320;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    });
  }

  return (
    <div className="b-shell-root app-frame" onPointerMove={handlePointerMove}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-xl focus:bg-[var(--pearl)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#1c1815]" href="#main">
        Skip to content
      </a>

      {/* Warm graphite & stitched leather desk surface */}
      <div className="b-desk" aria-hidden="true">
        {!reducedMotion && <div ref={glowRef} className="b-glow" />}
      </div>

      {/* Responsive 3-column desktop (>=800px) / edge-to-edge mobile shell */}
      <div className="b-shell">
        <WalletClaspDock />
        <WalletDeskPane />

        <main id="main" className="b-view" tabIndex={-1} aria-label="Compound">
          <div className="b-view-pad">
            {detailMeta ? (
              <header className="b-sub-hd">
                <Link
                  href={detailMeta.href}
                  className="b-rnd"
                  aria-label={detailMeta.backLabel}
                >
                  <ArrowLeft size={19} aria-hidden="true" />
                </Link>
                <h1 className="serif text-[30px] leading-tight text-[var(--ink)]">
                  {detailMeta.title}
                </h1>
              </header>
            ) : (
              <header className="b-top-hd">
                <div className="min-w-0">
                  <p className="eyebrow">
                    {isHome ? `${date} · ${greeting}` : date}
                  </p>
                  <h1 className="serif mt-0.5 text-[34px] leading-[1.05] text-[var(--ink)] md:text-[40px]">
                    {isHome ? `${firstName}’s wallet` : destination.label}
                  </h1>
                </div>
                <div className="flex flex-none items-center gap-2">
                  <button
                    type="button"
                    className="b-rnd"
                    aria-pressed={masked}
                    aria-label={masked ? "Privacy mode on: balances hidden" : "Privacy mode off"}
                    onClick={togglePrivacy}
                  >
                    {masked ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                  </button>
                  <NotificationBell />
                </div>
              </header>
            )}

            <motion.div
              key={pathname}
              className="b-content"
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reducedMotion ? { duration: 0.01 } : springs.smooth}
            >
              {children}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
