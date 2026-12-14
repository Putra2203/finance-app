"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatCompactIdr, formatIdr } from "@/modules/account/settings/format";
import { springRaw } from "./tokens";

export interface AnimatedMoneyProps {
  /** Exact integer IDR string from the PostgreSQL ledger. */
  valueIdr: string | null | undefined;
  /** Prefix positive amounts with `+` and negative amounts with `−`. */
  signed?: boolean;
  /** Compact display (`Rp2.8M`) with full value exposed via `aria-label` and `title`. */
  compact?: boolean;
  /** Privacy mode: hides value without animating or mounting real digits. */
  masked?: boolean;
  /** Pending state: renders width-matched transparent skeleton bar, never `Rp0`. */
  pending?: boolean;
  /** Width-matched transparent placeholder string while pending. */
  placeholder?: string;
  className?: string;
}

const MAX_ANIMATABLE = BigInt(Number.MAX_SAFE_INTEGER);

function formatSigned(raw: string, signed: boolean, compact: boolean): string {
  const n = BigInt(raw);
  const abs = n < 0n ? -n : n;
  const prefix = n < 0n ? "−" : signed && n > 0n ? "+" : "";
  const formatted = compact ? formatCompactIdr(abs.toString()) : formatIdr(abs.toString());
  return prefix + formatted;
}

/**
 * Pure helper for AnimatedMoney transition decisions (unit-testable).
 */
export function shouldAnimateMoney(
  prevIdr: string | null,
  nextIdr: string | null | undefined,
  opts: { masked?: boolean; pending?: boolean; reducedMotion?: boolean },
): boolean {
  if (opts.masked || opts.pending || opts.reducedMotion) return false;
  if (!prevIdr || !nextIdr || prevIdr === nextIdr) return false;
  try {
    const a = BigInt(prevIdr);
    const b = BigInt(nextIdr);
    const absA = a < 0n ? -a : a;
    const absB = b < 0n ? -b : b;
    return absA <= MAX_ANIMATABLE && absB <= MAX_ANIMATABLE;
  } catch {
    return false;
  }
}

export function AnimatedMoney({
  valueIdr,
  signed = false,
  compact = false,
  masked = false,
  pending = false,
  placeholder = "Rp00.000.000",
  className = "",
}: AnimatedMoneyProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const prevConfirmedRef = useRef<string | null>(null);
  const [displayIdr, setDisplayIdr] = useState<string | null>(valueIdr ?? null);

  useEffect(() => {
    if (pending || masked || !valueIdr) {
      prevConfirmedRef.current = null;
      return;
    }

    const prev = prevConfirmedRef.current;
    prevConfirmedRef.current = valueIdr;

    if (!shouldAnimateMoney(prev, valueIdr, { masked, pending, reducedMotion })) {
      setDisplayIdr(valueIdr);
      return;
    }

    const fromNum = Number(BigInt(prev!));
    const toNum = Number(BigInt(valueIdr));
    const controls = animate(fromNum, toNum, {
      type: "spring",
      stiffness: springRaw.gentle.stiffness,
      damping: springRaw.gentle.damping,
      onUpdate: (latest) => {
        setDisplayIdr(Math.round(latest).toString());
      },
      onComplete: () => {
        setDisplayIdr(valueIdr);
      },
    });

    return () => {
      controls.stop();
    };
  }, [valueIdr, masked, pending, reducedMotion]);

  if (pending || !valueIdr) {
    return (
      <span className={`sk-slot num ${className}`.trim()} aria-hidden="true">
        {placeholder}
      </span>
    );
  }

  if (masked) {
    return (
      <span className={`num ${className}`.trim()} aria-label="Balance hidden">
        {signed ? "Rp••••" : "Rp••••••"}
      </span>
    );
  }

  const fullText = formatSigned(valueIdr, signed, false);
  const shownText = formatSigned(displayIdr ?? valueIdr, signed, compact);

  return (
    <span
      className={`num ${className}`.trim()}
      aria-label={fullText}
      title={compact ? fullText : undefined}
    >
      {shownText}
    </span>
  );
}
