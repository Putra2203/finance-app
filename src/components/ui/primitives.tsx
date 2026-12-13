import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`card ${className}`} {...props} />;
}

export function Button({ variant = "primary", className = "", type = "button", ...props }:
  ComponentProps<"button"> & { variant?: "primary" | "secondary" | "outline" | "danger" }) {
  return <button type={type} className={`button ${className}`} data-variant={variant} {...props} />;
}

export function Field({ id, label, hint, error, children }:
  { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      {children}
      {hint && <small className="label" id={`${id}-hint`}>{hint}</small>}
      {error && <small className="field-error" id={`${id}-error`} role="alert">{error}</small>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <Card className="empty-state">
      <span className="icon-well"><Icon size={26} aria-hidden /></span>
      <h2>{title}</h2>
      <p className="subtle">{description}</p>
    </Card>
  );
}

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M4 18 9 12l3.5 3L20 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="6" r="2.2" fill="currentColor" />
      </svg>
    </span>
  );
}
