"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  CalendarDays,
  ChevronUp,
  Eye,
  EyeOff,
  House,
  Plus,
  ReceiptText,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUnreadCount } from "@/modules/notifications/client/badge";
import { springs } from "@/lib/motion/tokens";
import { usePrivacy } from "./experience-context";

export const DESTINATIONS = [
  { href: "/home", label: "Home", icon: House },
  { href: "/activity", label: "Activity", icon: ReceiptText },
  { href: "/plan", label: "Plan", icon: CalendarDays },
  { href: "/wealth", label: "Wealth", icon: TrendingUp },
  { href: "/assistant", label: "Assistant", icon: Sparkles },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: SlidersHorizontal },
] as const;

/** Sinusoidal horizontal arc offset in px matching Direction B spec: round(40 * sin(j/6 * π)) */
const ARC_OFFSETS = [0, 20, 35, 40, 35, 20, 0] as const;

export function activeDestinationFor(pathname: string) {
  return (
    DESTINATIONS.find((d) => pathname === d.href || pathname.startsWith(`${d.href}/`)) ??
    DESTINATIONS[0]
  );
}

export function WalletClaspDock() {
  const pathname = usePathname();
  const router = useRouter();
  const unread = useUnreadCount();
  const { masked, togglePrivacy } = usePrivacy();
  const [menuOpen, setMenuOpen] = useState(false);

  const curBtnRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);
  const swipeStartY = useRef<number | null>(null);

  const current = activeDestinationFor(pathname);
  const CurrentIcon = current.icon;

  const closeMenu = useCallback((restoreFocus = true) => {
    setMenuOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => curBtnRef.current?.focus({ preventScroll: true }));
    }
  }, []);

  const openMenu = useCallback(() => {
    setMenuOpen(true);
    requestAnimationFrame(() => {
      const idx = DESTINATIONS.findIndex((d) => d.href === current.href);
      itemRefs.current[idx >= 0 ? idx : 0]?.focus({ preventScroll: true });
    });
  }, [current.href]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        return;
      }
      const items = itemRefs.current.filter((el): el is HTMLAnchorElement => el !== null);
      const idx = items.indexOf(document.activeElement as HTMLAnchorElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        items[items.length - 1]?.focus();
      } else if (e.key === "Tab") {
        closeMenu(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, closeMenu]);

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    longPressFired.current = false;
    swipeStartY.current = e.clientY;
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      openMenu();
    }, 420);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (swipeStartY.current === null) return;
    const dy = e.clientY - swipeStartY.current;
    if (Math.abs(dy) > 8 && longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    if (dy < -20 && !menuOpen) {
      swipeStartY.current = null;
      longPressFired.current = true;
      openMenu();
    }
  }

  function clearPress() {
    swipeStartY.current = null;
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function handleCurClick() {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    if (menuOpen) closeMenu(false);
    else openMenu();
  }

  // Contextual action button adapting per route
  const contextualAction = (() => {
    if (current.href === "/plan") {
      return {
        label: "Log expense",
        ariaLabel: "Log expense",
        icon: Plus,
        onClick: () => router.push("/activity?entry=add"),
      };
    }
    if (current.href === "/wealth") {
      return {
        label: "Goals",
        ariaLabel: "Open goals",
        icon: Target,
        onClick: () => router.push("/wealth?tab=goals"),
      };
    }
    if (current.href === "/notifications") {
      return {
        label: "Preferences",
        ariaLabel: "Notification preferences",
        icon: SlidersHorizontal,
        onClick: () => router.push("/notifications?view=settings"),
      };
    }
    if (current.href === "/settings") {
      return {
        label: masked ? "Show" : "Privacy",
        ariaLabel: masked ? "Turn privacy mode off" : "Turn privacy mode on",
        icon: masked ? Eye : EyeOff,
        onClick: togglePrivacy,
      };
    }
    return {
      label: "Add",
      ariaLabel: "Add entry",
      icon: Plus,
      onClick: () => router.push("/activity?entry=add"),
    };
  })();

  const ActionIcon = contextualAction.icon;

  return (
    <nav className={`b-dock ${menuOpen ? "is-open" : ""}`} aria-label="Primary navigation">
      {/* Mobile arc backdrop scrim */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="b-dk-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => closeMenu(true)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Destinations: arc fan on mobile when open, always-visible vertical rail on desktop (>=800px) */}
      <div
        id="wallet-clasp-menu"
        className={`b-dk-menu ${menuOpen ? "is-open" : ""}`}
        aria-label="Destinations"
      >
        {DESTINATIONS.map((dest, index) => {
          const Icon = dest.icon;
          const isActive = current.href === dest.href;
          const showBadge = dest.href === "/notifications" && unread > 0;
          return (
            <Link
              key={dest.href}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              href={dest.href}
              prefetch={false}
              className="b-dk-item"
              style={{
                ["--arc-x" as string]: `${ARC_OFFSETS[index]}px`,
                ["--arc-i" as string]: DESTINATIONS.length - 1 - index,
                ["--arc-idx" as string]: index,
              }}
              aria-current={isActive ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              <span className="b-dk-item-ic" aria-hidden="true">
                <Icon size={19} />
              </span>
              <span className="b-dk-item-lbl">{dest.label}</span>
              {showBadge && (
                <span className="b-dk-item-bd" aria-label={`${unread} unread`}>
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Wallet Clasp pill bar (mobile) + bottom contextual button (desktop) */}
      <div className="b-dk-bar">
        <button
          ref={curBtnRef}
          type="button"
          className="b-dk-cur"
          aria-haspopup="true"
          aria-expanded={menuOpen}
          aria-controls="wallet-clasp-menu"
          aria-label={`${current.label} — open all sections${unread > 0 ? `, ${unread} unread notifications` : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={clearPress}
          onPointerCancel={clearPress}
          onPointerLeave={clearPress}
          onClick={handleCurClick}
        >
          <span className="b-dk-ic" aria-hidden="true">
            <CurrentIcon size={20} />
            {unread > 0 && current.href !== "/notifications" && (
              <span className="b-dk-dot">{unread > 99 ? "99+" : unread}</span>
            )}
          </span>
          <span className="b-dk-lbl serif">{current.label}</span>
          <ChevronUp size={16} className="b-dk-chev" aria-hidden="true" />
        </button>

        <motion.button
          type="button"
          className="b-dk-act"
          aria-label={contextualAction.ariaLabel}
          whileTap={{ scale: 0.96 }}
          transition={springs.snap}
          onClick={() => {
            setMenuOpen(false);
            contextualAction.onClick();
          }}
        >
          <ActionIcon size={19} aria-hidden="true" />
          <span>{contextualAction.label}</span>
        </motion.button>
      </div>
    </nav>
  );
}
