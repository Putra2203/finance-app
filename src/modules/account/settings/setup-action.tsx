"use client";

import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { send } from "@/lib/client-api";
import type { Account } from "./schema";

export function SetupAction({ nextStep, complete = false }: { nextStep: number; complete?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <>
      <Button disabled={pending} onClick={async () => {
        setPending(true);
        setError(undefined);
        const result = await send<Account>("/api/me/onboarding", "POST", { changes: {}, nextStep, complete });
        if (result.error) {
          setError(result.error);
          setPending(false);
          return;
        }
        window.location.assign(complete ? "/home" : `/onboarding?step=${nextStep}`);
      }}>
        {pending ? "Menyimpan…" : complete ? "Buka Beranda" : "Mulai"}
      </Button>
      {error && <p className="form-note form-error" role="alert">{error}</p>}
    </>
  );
}
