"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { financialQueryKey } from "@/components/financial-query";

export function GmailAppOpen() {
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let requestedAt = 0;
    let active = true;
    const update = () => {
      if (!active) return;
      void queryClient.invalidateQueries({ queryKey: financialQueryKey });
      router.refresh();
    };
    const onOpen = () => {
      if (document.visibilityState !== "visible" || Date.now() - requestedAt < 5 * 60_000) return;
      requestedAt = Date.now();
      void fetch("/api/gmail/sync", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trigger: "app_open" }),
      }).then(async response => {
        if (!response.ok) return;
        const { data } = await response.json();
        if (data?.id || data?.outcome === "expired") update();
      }).catch(() => undefined);
    };
    onOpen();
    document.addEventListener("visibilitychange", onOpen);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onOpen);
    };
  }, [queryClient, router]);
  return null;
}
