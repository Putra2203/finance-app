"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/wallet-primitives";
import { send } from "@/lib/client-api";
import type { Account } from "./schema";

export function SetupAction({ nextStep, complete = false }: { nextStep: number; complete?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <>
      <ActionButton
        variant="primary"
        pending={pending}
        onClick={async () => {
          setPending(true);
          setError(undefined);
          const result = await send<Account>("/api/me/onboarding", "POST", { changes: {}, nextStep, complete });
          if (result.error) {
            setError(result.error);
            setPending(false);
            return;
          }
          window.location.assign(complete ? "/home" : `/onboarding?step=${nextStep}`);
        }}
      >
        {pending ? "Saving…" : complete ? "Open Home" : "Get started"}
      </ActionButton>
      {error && (
        <p className="form-note form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
