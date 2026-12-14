"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, type PanInfo } from "motion/react";
import { ChevronLeft, ChevronRight, Plus, Wallet as WalletIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { Wallet } from "../domain/contracts";
import { springs } from "@/lib/motion/tokens";
import { WalletCard } from "./wallet-card";
import { walletRoleLabel } from "./wallet-variant";

export interface WalletStackProps {
  wallets: Wallet[];
  activeWalletId: string | null;
  onSelectWallet: (id: string) => void;
  onOpenWallet?: (wallet: Wallet) => void;
  masked?: boolean;
  pending?: boolean;
  className?: string;
}

const PEEK = 26;

export function WalletStack({
  wallets,
  activeWalletId,
  onSelectWallet,
  onOpenWallet,
  masked = false,
  pending = false,
  className = "",
}: WalletStackProps) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [dragOffset, setDragOffset] = useState(0);
  const [liveMessage, setLiveMessage] = useState("");

  const activeWallets = wallets.filter((w) => !w.archivedAt);
  const count = activeWallets.length;
  const currentIndex = Math.max(
    0,
    activeWallets.findIndex((w) => w.id === activeWalletId),
  );
  const active = activeWallets[currentIndex] ?? null;

  useEffect(() => {
    if (active) {
      setLiveMessage(`${active.name}, ${currentIndex + 1} of ${count}`);
    }
  }, [active, currentIndex, count]);

  function step(delta: number) {
    if (count <= 1) return;
    const nextIdx = (currentIndex + delta + count) % count;
    onSelectWallet(activeWallets[nextIdx].id);
  }

  function openActive(wallet: Wallet) {
    if (onOpenWallet) {
      onOpenWallet(wallet);
    } else {
      router.push(`/activity/wallets/${wallet.id}`);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (pending || !active) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openActive(active);
    }
  }

  function handleDrag(_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (count <= 1 || pending) return;
    setDragOffset(info.offset.x);
  }

  function handleDragEnd(_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    setDragOffset(0);
    if (count <= 1 || pending) return;
    if (info.offset.x < -48 || info.velocity.x < -380) {
      step(1);
    } else if (info.offset.x > 48 || info.velocity.x > 380) {
      step(-1);
    }
  }

  if (!pending && count === 0) {
    return (
      <section className={`b-deck ${className}`.trim()} aria-label="Wallet cards">
        <div className="b-mat">
          <div className="relative z-10 flex min-h-[210px] flex-col items-center justify-center gap-3 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[rgba(255,240,220,0.08)] text-[var(--pearl)]">
              <WalletIcon size={20} aria-hidden="true" />
            </span>
            <p className="serif text-2xl text-[var(--ink)]">No wallets yet</p>
            <p className="max-w-[240px] text-xs text-[var(--mute)]">
              Add a wallet and it will appear here as a physical card.
            </p>
            <Link href="/activity?tab=wallets" className="b-btn" data-variant="primary">
              <Plus size={16} aria-hidden="true" />
              Add a wallet
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const visibleSlots = Math.min(Math.max(count, pending ? 3 : 1), 4);
  const stackPaddingTop = (visibleSlots - 1) * PEEK;

  // Render up to 4 cards in visual depth order (back-to-front)
  const displayItems: { wallet: Wallet; rel: number }[] = pending
    ? [
        { wallet: { id: "sk-0", name: "Wallet", type: "BANK", protected: false, balanceIdr: "0", openedAt: null, archivedAt: null }, rel: 2 },
        { wallet: { id: "sk-1", name: "Wallet", type: "E_WALLET", protected: false, balanceIdr: "0", openedAt: null, archivedAt: null }, rel: 1 },
        { wallet: { id: "sk-2", name: "Wallet", type: "SAVINGS", protected: true, balanceIdr: "0", openedAt: null, archivedAt: null }, rel: 0 },
      ]
    : Array.from({ length: visibleSlots }, (_, idx) => {
        const rel = visibleSlots - 1 - idx;
        const w = activeWallets[(currentIndex + rel) % count];
        return { wallet: w, rel };
      });

  return (
    <section className={`b-deck ${className}`.trim()} aria-label="Wallet cards">
      <div className="b-mat">
        <div
          className="b-stack"
          role="group"
          aria-roledescription="carousel"
          aria-label="Wallet card stack"
          aria-busy={pending || undefined}
          style={{ paddingTop: `${stackPaddingTop}px` }}
          onKeyDown={handleKeyDown}
        >
          {/* Invisible sizing card ensures exact ISO 1.586 height with zero JS ResizeObserver jitter */}
          <div className="invisible pointer-events-none" aria-hidden="true">
            <div className="wcard wc-default" />
          </div>

          {displayItems.map(({ wallet, rel }) => {
            const isFront = rel === 0;
            const y = stackPaddingTop - rel * PEEK;
            const scale = 1 - rel * 0.045;
            const dim = rel * 0.14;
            const zIndex = 20 - rel * 4;
            const xShift = isFront ? dragOffset * 0.35 : 0;

            return (
              <motion.div
                key={wallet.id}
                className={`b-cs ${isFront ? "is-front" : ""}`}
                style={{
                  zIndex,
                  ["--dim" as string]: dim.toFixed(2),
                }}
                animate={{
                  y,
                  x: xShift,
                  scale,
                  opacity: 1,
                }}
                transition={reducedMotion ? { duration: 0.01 } : springs.lively}
                drag={isFront && count > 1 && !pending ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.45}
                onDrag={isFront ? handleDrag : undefined}
                onDragEnd={isFront ? handleDragEnd : undefined}
                role={pending ? undefined : "button"}
                tabIndex={pending ? -1 : isFront ? 0 : -1}
                aria-hidden={!isFront || pending}
                aria-label={
                  isFront && !pending
                    ? `Open ${wallet.name}. Arrow keys switch wallet.`
                    : `Bring ${wallet.name} to front`
                }
                onClick={() => {
                  if (pending) return;
                  if (isFront) openActive(wallet);
                  else onSelectWallet(wallet.id);
                }}
              >
                <WalletCard wallet={wallet} masked={masked} skeleton={pending} />
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Controls: ‹ Name + role › + dot picker */}
      {active && (
        <div className={`b-ctl ${pending ? "skm" : ""}`} aria-busy={pending || undefined}>
          <div className="b-ctl-row">
            <button
              type="button"
              className="b-rnd"
              disabled={count <= 1 || pending}
              aria-label="Previous wallet"
              onClick={() => step(-1)}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <div className="b-ctl-title">
              <b className="serif">{pending ? "Loading wallet" : active.name}</b>
              <small>
                {walletRoleLabel(active)} · {currentIndex + 1} of {count}
              </small>
            </div>
            <button
              type="button"
              className="b-rnd"
              disabled={count <= 1 || pending}
              aria-label="Next wallet"
              onClick={() => step(1)}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          {count > 1 && count <= 9 && (
            <div className="b-dots" role="group" aria-label="Choose wallet">
              {activeWallets.map((w) => {
                const selected = w.id === active.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    aria-label={w.name}
                    aria-pressed={selected}
                    disabled={pending}
                    onClick={() => onSelectWallet(w.id)}
                  >
                    <i />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </span>
    </section>
  );
}
