"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { ActionButton } from "@/components/ui/wallet-primitives";
import { clearDevice } from "@/modules/notifications/client/browser";
import { send } from "@/lib/client-api";
import { notifyOtherTabsOfLogout } from "./browser-session";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <div className="grid gap-2">
      <ActionButton
        variant="danger"
        pending={pending}
        onClick={async () => {
          setPending(true);
          setError(undefined);
          const result = await send<{ redirectTo: string }>("/api/auth/logout", "POST");
          if (result.error) {
            setError(result.error);
            setPending(false);
            return;
          }
          document.documentElement.dataset.sessionSuspended = "true";
          notifyOtherTabsOfLogout();
          await Promise.race([clearDevice(), new Promise((resolve) => setTimeout(resolve, 1200))]);
          window.location.replace(result.data!.redirectTo);
        }}
      >
        <LogOut size={17} aria-hidden="true" />
        {pending ? "Signing out…" : "Sign out"}
      </ActionButton>
      {error && (
        <p className="form-note form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
