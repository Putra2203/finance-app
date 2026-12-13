"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { clearDevice } from "@/modules/notifications/client/browser";
import { send } from "@/lib/client-api";
import { notifyOtherTabsOfLogout } from "./browser-session";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <div className="form-stack">
      <Button variant="danger" disabled={pending} onClick={async () => {
        setPending(true);
        setError(undefined);
        const result = await send<{ redirectTo: string }>("/api/auth/logout", "POST");
        if (result.error) {
          setError(result.error);
          setPending(false);
          return;
        }
        document.documentElement.dataset.sessionSuspended="true";
        notifyOtherTabsOfLogout();
        await Promise.race([clearDevice(),new Promise(resolve=>setTimeout(resolve,1200))]);
        window.location.replace(result.data!.redirectTo);
      }}>
        <LogOut size={18} aria-hidden />{pending ? "Sedang keluar…" : "Keluar"}
      </Button>
      {error && <p className="form-note form-error" role="alert">{error}</p>}
    </div>
  );
}
