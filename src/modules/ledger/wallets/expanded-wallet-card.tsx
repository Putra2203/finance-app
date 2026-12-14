"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Wallet } from "../domain/contracts";
import { springRaw } from "@/lib/motion/tokens";
import { AnimatedMoney } from "@/lib/motion/animated-money";
import { useOptionalExperience } from "@/components/shell/experience-context";
import { WalletCard } from "./wallet-card";
import { resolveWalletVariant, walletSwatchColor } from "./wallet-variant";

/**
 * Expanded physical wallet card for Wallet Detail (/activity/wallets/[id]).
 * - Runs a cross-route FLIP spring entrance when opened from WalletStack on mobile.
 * - Direct deep links skip FLIP cleanly with zero flash.
 * - On mobile (<800px), smoothly collapses into a sticky summary pill as the user scrolls.
 */
export function ExpandedWalletCard({
  wallet,
  masked = false,
}: {
  wallet: Pick<Wallet, "id" | "name" | "type" | "protected" | "balanceIdr">;
  masked?: boolean;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const cardWrapRef = useRef<HTMLDivElement>(null);
  const [collapseProgress, setCollapseProgress] = useState(0);

  const experience = useOptionalExperience();
  const consumeWalletFlipOrigin = experience?.consumeWalletFlipOrigin ?? null;

  // Cross-route FLIP entrance from tapped WalletStack card
  useEffect(() => {
    if (reducedMotion || !consumeWalletFlipOrigin || !cardWrapRef.current) return;
    const origin = consumeWalletFlipOrigin(wallet.id);
    if (!origin) return;

    const el = cardWrapRef.current;
    const to = el.getBoundingClientRect();
    if (!to.width || !to.height) return;

    const dx = origin.rect.left - to.left;
    const dy = origin.rect.top - to.top;
    const scale = origin.rect.width / to.width;

    el.style.transformOrigin = "0 0";
    el.style.position = "relative";
    el.style.zIndex = "30";

    const controls = animate(0, 1, {
      type: "spring",
      stiffness: springRaw.lively.stiffness,
      damping: springRaw.lively.damping,
      onUpdate: (t) => {
        const x = dx * (1 - t);
        const y = dy * (1 - t);
        const s = scale + (1 - scale) * t;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
      },
      onComplete: () => {
        el.style.transform = "";
        el.style.transformOrigin = "";
        el.style.zIndex = "";
      },
    });

    return () => {
      controls.stop();
      el.style.transform = "";
      el.style.transformOrigin = "";
      el.style.zIndex = "";
    };
  }, [wallet.id, reducedMotion, consumeWalletFlipOrigin]);

  // Mobile scroll-linked card collapse & sticky pill reveal
  useEffect(() => {
    const viewEl = document.querySelector<HTMLElement>(".b-view");
    if (!viewEl) return;

    let raf = 0;
    const sync = () => {
      raf = 0;
      if (window.innerWidth >= 800) {
        setCollapseProgress(0);
        return;
      }
      const p = Math.min(1, Math.max(0, (viewEl.scrollTop - 36) / 130));
      setCollapseProgress(p);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };

    viewEl.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    sync();

    return () => {
      viewEl.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const swatch = walletSwatchColor(resolveWalletVariant(wallet));
  const pillVisible = collapseProgress > 0.15;

  return (
    <>
      {/* Mobile sticky collapse pill */}
      <div
        className="b-dt-pill min-[800px]:hidden"
        aria-hidden={!pillVisible}
        style={{
          opacity: collapseProgress,
          transform: reducedMotion ? "none" : `translate3d(0, ${((1 - collapseProgress) * 8).toFixed(1)}px, 0)`,
          pointerEvents: pillVisible ? "auto" : "none",
        }}
      >
        <i className="b-dt-sw" style={{ background: swatch }} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[13px] font-semibold text-[var(--ink)]">{wallet.name}</b>
          <em className="block text-xs not-italic text-[var(--mute)]">
            <AnimatedMoney valueIdr={wallet.balanceIdr} masked={masked} />
          </em>
        </span>
      </div>

      {/* Expanded physical wallet card */}
      <div
        ref={cardWrapRef}
        className="mx-auto w-full max-w-[400px]"
        style={
          !reducedMotion && collapseProgress > 0
            ? {
                transform: `translate3d(0, ${(-collapseProgress * 12).toFixed(1)}px, 0) scale(${(1 - collapseProgress * 0.12).toFixed(3)})`,
                opacity: 1 - collapseProgress * 0.78,
              }
            : undefined
        }
      >
        <WalletCard wallet={wallet} masked={masked} />
      </div>
    </>
  );
}
