"use client";

import { useReducedMotion } from "motion/react";
import { useRef } from "react";
import type { Wallet } from "../domain/contracts";
import { AnimatedMoney } from "@/lib/motion/animated-money";
import { MONEY_PLACEHOLDERS } from "@/lib/loading/types";
import { resolveWalletVariant, type WalletVisualVariant } from "./wallet-variant";

export interface WalletCardProps {
  wallet: Pick<Wallet, "id" | "name" | "type" | "protected" | "balanceIdr">;
  showBalance?: boolean;
  masked?: boolean;
  skeleton?: boolean;
  sheen?: boolean;
  className?: string;
}

function CardArtwork({
  variant,
  name,
}: {
  variant: WalletVisualVariant;
  name: string;
}) {
  if (variant === "blue" || variant === "gold" || variant === "platinum") {
    const tier = variant === "blue" ? "Blue" : variant === "gold" ? "Gold" : "Platinum";
    return (
      <>
        <span className="wc-wave" aria-hidden="true" />
        <span className="wc-chip" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <svg
          className="wc-nfc"
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M7 7.5a7 7 0 010 9M11 5a11 11 0 010 14M15 2.5a15 15 0 010 19" />
        </svg>
        <span className="wc-brand">
          Paspor <b>{tier}</b>
        </span>
        <span className="wc-type">DEBIT · WALLET</span>
      </>
    );
  }

  if (variant === "shopeepay") {
    return (
      <>
        <svg className="wc-bag" viewBox="0 0 64 64" aria-hidden="true">
          <path
            d="M14 22h36l-3 30a4 4 0 01-4 3.6H21a4 4 0 01-4-3.6L14 22z"
            fill="#fff"
            opacity=".95"
          />
          <path
            d="M23 24v-4a9 9 0 0118 0v4"
            fill="none"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <text
            x="32"
            y="48"
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
            fill="#EE4D2D"
            fontFamily="system-ui"
          >
            S
          </text>
        </svg>
        <span className="wc-brand">ShopeePay</span>
        <span className="wc-type">DIGITAL WALLET</span>
        <svg className="wc-qr" viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
          <path d="M3 3h7v7H3zM5 5v3h3V5zM14 3h7v7h-7zM16 5v3h3V5zM3 14h7v7H3zM5 16v3h3v-3zM14 14h3v3h-3zM18 14h3v3h-3zM14 18h3v3h-3zM18 18h3v3h-3z" />
        </svg>
      </>
    );
  }

  if (variant === "cash") {
    return (
      <>
        <span className="wc-guil" aria-hidden="true" />
        <span className="wc-band" aria-hidden="true" />
        <span className="wc-brand">Cash</span>
        <span className="wc-type">CASH</span>
        <span className="wc-seal" aria-hidden="true">
          <i />
        </span>
      </>
    );
  }

  if (variant === "savings") {
    return (
      <>
        <span className="wc-ring" aria-hidden="true" />
        <svg
          className="wc-lock"
          viewBox="0 0 24 24"
          width="26"
          height="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <rect x="5" y="11" width="14" height="9" rx="2.4" />
          <path d="M8 11V8a4 4 0 018 0v3" />
        </svg>
        <span className="wc-brand">
          Protected <b>Vault</b>
        </span>
        <span className="wc-type">PROTECTED</span>
      </>
    );
  }

  if (variant === "invest") {
    return (
      <>
        <span className="wc-holo" aria-hidden="true" />
        <svg
          className="wc-spark"
          viewBox="0 0 120 36"
          width="120"
          height="36"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 30l14-6 12 3 16-12 14 6 18-15 16 8 20-14" />
        </svg>
        <span className="wc-brand">
          Growth <b>Asset</b>
        </span>
        <span className="wc-type">INVESTMENT</span>
      </>
    );
  }

  if (variant === "liability") {
    return (
      <>
        <span className="wc-ring" aria-hidden="true" />
        <span className="wc-brand">
          {name.slice(0, 14)}
        </span>
        <span className="wc-type">LIABILITY</span>
      </>
    );
  }

  return (
    <>
      <span className="wc-ring" aria-hidden="true" />
      <span className="wc-brand">
        Wallet <b>Account</b>
      </span>
      <span className="wc-type">ACCOUNT</span>
    </>
  );
}

export function WalletCard({
  wallet,
  showBalance = true,
  masked = false,
  skeleton = false,
  sheen = true,
  className = "",
}: WalletCardProps) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const variant = resolveWalletVariant(wallet);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!sheen || skeleton || reducedMotion || e.pointerType !== "mouse" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const mx = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
    const my = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
    cardRef.current.style.setProperty("--mx", mx);
    cardRef.current.style.setProperty("--my", my);
  }

  function handlePointerLeave() {
    if (!cardRef.current) return;
    cardRef.current.style.removeProperty("--mx");
    cardRef.current.style.removeProperty("--my");
  }

  return (
    <div
      ref={cardRef}
      className={`wcard wc-${variant} ${skeleton ? "is-sk" : ""} ${className}`.trim()}
      data-wallet-id={wallet.id}
      aria-hidden={skeleton || undefined}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <span className="wc-tex" aria-hidden="true" />
      <CardArtwork variant={variant} name={wallet.name} />
      <span className="wc-name">{skeleton ? "Wallet" : wallet.name}</span>
      {showBalance && (
        <span className="wc-bal">
          {skeleton ? (
            MONEY_PLACEHOLDERS.wallet
          ) : (
            <AnimatedMoney valueIdr={wallet.balanceIdr} masked={masked} />
          )}
        </span>
      )}
      <span className="wc-sheen" aria-hidden="true" />
    </div>
  );
}
