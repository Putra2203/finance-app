"use client";

import { ActionButton, Surface } from "@/components/ui/wallet-primitives";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="auth-frame">
      <Surface className="grid gap-3" role="alert">
        <h1 className="serif text-3xl text-[var(--ink)]">This page couldn’t load</h1>
        <p className="sub">Your saved data is safe. Check your connection and try again.</p>
        <ActionButton variant="primary" className="justify-self-start" onClick={reset}>
          Try again
        </ActionButton>
      </Surface>
    </main>
  );
}
