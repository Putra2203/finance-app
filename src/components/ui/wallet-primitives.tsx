"use client";

import type { ComponentProps, ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { springs } from "@/lib/motion/tokens";

export function Surface({
  material = "card",
  className = "",
  ...props
}: ComponentProps<"section"> & { material?: "card" | "pocket" | "paper" }) {
  const matClass =
    material === "pocket" ? "b-mat" : material === "paper" ? "b-paper" : "b-card-s";
  return <section className={`${matClass} ${className}`.trim()} {...props} />;
}

export function ActionButton({
  variant = "secondary",
  pending = false,
  className = "",
  type = "button",
  disabled,
  children,
  ...props
}: ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  pending?: boolean;
}) {
  return (
    <button
      type={type}
      className={`b-btn ${pending ? "b-pending" : ""} ${className}`.trim()}
      data-variant={variant}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  ghost = false,
  badge,
  className = "",
  type = "button",
  children,
  ...props
}: ComponentProps<"button"> & {
  ghost?: boolean;
  badge?: number;
}) {
  return (
    <button
      type={type}
      className={`b-rnd ${className}`.trim()}
      data-ghost={ghost ? "true" : undefined}
      {...props}
    >
      {children}
      {typeof badge === "number" && badge > 0 && (
        <span
          className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-[9px] bg-[var(--lav)] px-[5px] text-[11px] font-bold leading-none text-[#17131f]"
          aria-hidden="true"
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </button>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className = "",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div className={`b-seg ${className}`.trim()} role="group" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className="b-seg-btn"
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.icon}
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ToggleSwitch({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="b-swt"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <i className="b-swt-track" aria-hidden="true" />
    </button>
  );
}

export function StatusPill({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: "neutral" | "positive" | "warning" | "info" | "accent";
  className?: string;
  children: ReactNode;
}) {
  const toneClass = {
    neutral: "bg-[rgba(255,240,220,0.08)] text-[var(--ink)]",
    positive: "bg-[rgba(134,214,163,0.14)] text-[var(--pos)]",
    warning: "bg-[rgba(240,178,90,0.16)] text-[var(--warn)]",
    info: "bg-[rgba(156,201,232,0.14)] text-[var(--ice)]",
    accent: "bg-[rgba(182,164,255,0.16)] text-[var(--lav)]",
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${toneClass} ${className}`.trim()}
    >
      {children}
    </span>
  );
}

export function ToastBanner({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          aria-live="polite"
          className="b-toast"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={springs.snap}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
