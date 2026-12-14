"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { COMPONENT_LABELS, EMPTY_COPY, type ComponentKey, type ContentState } from "./types";

/**
 * Shared-geometry skeleton boundary.
 * When `status === "pending"`, applies `.skm`, `inert`, `aria-busy="true"`,
 * coordinated vertical shimmer lag (`--sk-delay`), and a polite screen-reader announcement.
 * Never replaces valid content during background refresh.
 */
export function SkeletonBoundary({
  componentKey,
  status,
  onRetry,
  emptyAction,
  emptyTitle,
  emptyDescription,
  errorMessage,
  className = "",
  children,
}: {
  componentKey: ComponentKey;
  status: ContentState;
  onRetry?: () => void;
  emptyAction?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  errorMessage?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const label = COMPONENT_LABELS[componentKey];

  useEffect(() => {
    const el = ref.current;
    if (!el || status !== "pending") return;
    const viewportH = window.innerHeight || 800;
    const top = el.getBoundingClientRect().top;
    const lag = -1.9 + Math.max(0, Math.min(1.4, (top / viewportH) * 0.9));
    el.style.setProperty("--sk-delay", `${lag.toFixed(2)}s`);
  }, [status]);

  if (status === "error") {
    return (
      <ErrorCard
        title={`${label} couldn’t load`}
        description={errorMessage ?? "Your saved data is safe. Nothing was changed."}
        onRetry={onRetry}
        className={className}
      />
    );
  }

  if (status === "empty") {
    const fallback = EMPTY_COPY[componentKey];
    const title = emptyTitle ?? fallback?.[0] ?? "Nothing here yet";
    const description = emptyDescription ?? fallback?.[1] ?? "";
    return (
      <EmptyCard title={title} description={description} action={emptyAction} className={className} />
    );
  }

  if (status === "pending") {
    return (
      <div
        ref={ref}
        className={`skm ${className}`.trim()}
        data-comp={componentKey}
        aria-busy="true"
      >
        <span className="sr-only" role="status">
          Loading {label.toLowerCase()}
        </span>
        <div inert aria-hidden="true">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className={className || undefined} data-comp={componentKey}>
      {children}
    </div>
  );
}

/**
 * Masks a single data leaf while pending without ever mounting real private values in the DOM.
 */
export function SkeletonSlot({
  pending,
  placeholder,
  className = "",
  children,
}: {
  pending: boolean;
  placeholder: string;
  className?: string;
  children: ReactNode;
}) {
  if (pending) {
    return (
      <span className={`sk-slot ${className}`.trim()} aria-hidden="true">
        {placeholder}
      </span>
    );
  }
  return <>{children}</>;
}

export function ErrorCard({
  title,
  description = "Your saved data is safe. Nothing was changed.",
  onRetry,
  className = "",
}: {
  title: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={`b-cmp-err ${className}`.trim()} role="alert">
      <b>{title}</b>
      <span>{description}</span>
      {onRetry && (
        <button type="button" className="b-btn" data-variant="ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyCard({
  title,
  description,
  action,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`b-cmp-empty ${className}`.trim()}>
      <b>{title}</b>
      {description && <span>{description}</span>}
      {action}
    </div>
  );
}

/**
 * Non-destructive background-refresh hairline + status pill overlay.
 * Never blanks or replaces underlying content.
 */
export function NetworkOverlay({ refreshing }: { refreshing: boolean }) {
  if (!refreshing) return null;
  return (
    <div className="b-net-ov" aria-hidden={false}>
      <div className="b-net-line" aria-hidden="true" />
      <div className="b-net-pill" role="status" aria-live="polite">
        Updating…
      </div>
    </div>
  );
}

/**
 * Pauses nonessential shimmer animations when the app is backgrounded.
 */
export function TabVisibilityGuard() {
  useEffect(() => {
    const sync = () => {
      document.documentElement.dataset.tabHidden = document.visibilityState === "hidden" ? "true" : "false";
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  return null;
}
