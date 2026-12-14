"use client";

import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { springs } from "@/lib/motion/tokens";

export interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  /** When true, prevents accidental dismissal without confirmation. */
  dirty?: boolean;
  /** Disable dismissal while a financial mutation is in flight. */
  busy?: boolean;
  className?: string;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function BottomSheet({
  open,
  title,
  onClose,
  dirty = false,
  busy = false,
  className = "",
  children,
}: BottomSheetProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const dragControls = useDragControls();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [kbOffset, setKbOffset] = useState(0);

  const requestClose = useCallback(() => {
    if (busy) return;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onClose();
  }, [busy, dirty, confirmDiscard, onClose]);

  useEffect(() => {
    if (!open) {
      setConfirmDiscard(false);
      setKbOffset(0);
      return;
    }

    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sheet = sheetRef.current;
    requestAnimationFrame(() => sheet?.focus({ preventScroll: true }));

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        requestClose();
        return;
      }
      if (event.key !== "Tab" || !sheetRef.current) return;
      const nodes = [...sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (node) => node.offsetParent !== null,
      );
      if (!nodes.length) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const vv = window.visualViewport;
    const onResize = () => {
      if (!vv) return;
      const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKbOffset(offset);
    };

    document.addEventListener("keydown", onKeyDown, true);
    vv?.addEventListener("resize", onResize);
    onResize();

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      vv?.removeEventListener("resize", onResize);
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, [open, requestClose]);

  function handleDragEnd(_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (busy) return;
    const height = sheetRef.current?.offsetHeight ?? 400;
    if (info.offset.y > height * 0.28 || info.velocity.y > 700) {
      requestClose();
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="b-sh-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={requestClose}
            aria-hidden="true"
          />
          <motion.section
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={`b-sh ${className}`.trim()}
            style={kbOffset > 0 ? { bottom: kbOffset } : undefined}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={springs.smooth}
            drag={busy ? false : "y"}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.6 }}
            onDragEnd={handleDragEnd}
          >
            <div
              className="b-sh-grip"
              aria-hidden="true"
              onPointerDown={(e) => {
                if (!busy) dragControls.start(e);
              }}
            >
              <i />
            </div>
            <header
              className="b-sh-hd"
              onPointerDown={(e) => {
                if (!busy && !(e.target instanceof Element && e.target.closest("button"))) {
                  dragControls.start(e);
                }
              }}
            >
              <h2 id={titleId}>{title}</h2>
              <button
                type="button"
                className="b-rnd"
                data-ghost="true"
                disabled={busy}
                aria-label={`Close ${title}`}
                onClick={requestClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            {confirmDiscard && (
              <div className="mx-5 mb-2 rounded-2xl border border-[var(--err-line)] bg-[var(--err-bg)] p-3 text-sm" role="alert">
                <p className="font-semibold text-[var(--err-ink)]">Discard unsaved changes?</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="b-btn flex-1"
                    data-variant="ghost"
                    onClick={() => setConfirmDiscard(false)}
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    className="b-btn flex-1"
                    data-variant="danger"
                    onClick={() => {
                      setConfirmDiscard(false);
                      onClose();
                    }}
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            <div className="b-sh-body">{children}</div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
