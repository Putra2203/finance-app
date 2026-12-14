"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { financialQueryKey } from "@/components/financial-query";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/primitives";

export function Sheet({ title, close, children, compact = false }: {
  title: string; close: () => void; children: ReactNode; compact?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className={`profile-sheet ledger-sheet ${compact ? "ledger-confirm" : ""}`}
      aria-labelledby={id} onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="ledger-sheet-layout">
        <div className="sheet-handle" aria-hidden />
        <header className="sheet-heading"><h2 id={id}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={close}><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function useLedgerAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const busy = useRef(false);
  const last = useRef<{ signature: string; key: string } | null>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  async function run<T>(path: string, method: "POST" | "PATCH" | "DELETE", payload?: unknown) {
    if (busy.current) return null;
    busy.current = true;
    setPending(true);
    setError(undefined);
    const body = JSON.stringify(payload);
    const signature = method + path + body;
    if (last.current?.signature !== signature) last.current = { key: crypto.randomUUID(), signature };
    try {
      const response = await fetch(path, {
        method, body, headers: { "Content-Type": "application/json", "Idempotency-Key": last.current.key },
      });
      const result = await response.json();
      if (!response.ok) {
        setError(
          typeof result.error?.message === "string"
            ? result.error.message
            : "We couldn’t save this. Nothing was changed.",
        );
        return null;
      }
      return result.data as T;
    } catch {
      setError("Connection lost before confirmation. Check your activity or retry with the same details.");
      return null;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  function saved(message: string) {
    last.current = null;
    setError(undefined);
    setSuccess(message);
    void queryClient.invalidateQueries({ queryKey: financialQueryKey });
    router.refresh();
  }

  return { run, pending, error, setError, success, saved };
}

export function Feedback({ text, error = false }: { text?: string; error?: boolean }) {
  if (!text) return null;
  return <p className={`form-note ${error ? "form-error" : ""}`} role={error ? "alert" : "status"}>{text}</p>;
}

export function FormFooter({ close, pending, label, danger = false }: {
  close: () => void; pending: boolean; label: string; danger?: boolean;
}) {
  return <footer className="sheet-footer">
    <Button variant="outline" onClick={close}>Cancel</Button>
    <Button type="submit" variant={danger ? "danger" : "primary"} disabled={pending}>
      {pending ? "Saving…" : label}
    </Button>
  </footer>;
}

export function fieldText(data: FormData, field: string) {
  return String(data.get(field) ?? "").trim();
}
