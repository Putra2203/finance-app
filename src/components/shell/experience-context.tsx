"use client";

import { MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Wallet } from "@/modules/ledger/domain/contracts";
import { TabVisibilityGuard } from "@/lib/loading/skeleton";
import { ToastBanner } from "@/components/ui/wallet-primitives";

const PRIVACY_KEY = "compound-privacy-mode";

export interface WalletFlipOrigin {
  walletId: string;
  rect: { left: number; top: number; width: number; height: number };
  at: number;
}

interface ExperienceContextValue {
  masked: boolean;
  togglePrivacy: () => void;
  setMasked: (value: boolean) => void;
  showToast: (message: string) => void;
  wallets: Wallet[];
  activeWalletId: string | null;
  setActiveWalletId: (id: string | null) => void;
  setWalletFlipOrigin: (origin: WalletFlipOrigin | null) => void;
  consumeWalletFlipOrigin: (walletId: string) => WalletFlipOrigin | null;
}

const ExperienceContext = createContext<ExperienceContextValue | null>(null);

export function ExperienceProvider({
  initialWallets,
  children,
}: {
  initialWallets: Wallet[];
  children: ReactNode;
}) {
  const [masked, setMaskedState] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeWalletId, setActiveWalletId] = useState<string | null>(
    () => initialWallets.find((w) => !w.archivedAt)?.id ?? null,
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flipOriginRef = useRef<WalletFlipOrigin | null>(null);

  const setWalletFlipOrigin = useCallback((origin: WalletFlipOrigin | null) => {
    flipOriginRef.current = origin;
  }, []);

  const consumeWalletFlipOrigin = useCallback((walletId: string): WalletFlipOrigin | null => {
    const current = flipOriginRef.current;
    if (!current || current.walletId !== walletId) return null;
    flipOriginRef.current = null;
    if (Date.now() - current.at > 1500) return null;
    return current;
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PRIVACY_KEY);
      if (saved === "1") setMaskedState(true);
    } catch {}
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const setMasked = useCallback((value: boolean) => {
    setMaskedState(value);
    try {
      localStorage.setItem(PRIVACY_KEY, value ? "1" : "0");
    } catch {}
  }, []);

  const togglePrivacy = useCallback(() => {
    setMaskedState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_KEY, next ? "1" : "0");
      } catch {}
      showToast(next ? "Privacy mode on — balances hidden" : "Privacy mode off");
      return next;
    });
  }, [showToast]);

  const activeWallets = initialWallets.filter((w) => !w.archivedAt);
  const resolvedActiveId =
    activeWalletId && activeWallets.some((w) => w.id === activeWalletId)
      ? activeWalletId
      : (activeWallets[0]?.id ?? null);

  return (
    <MotionConfig reducedMotion="user">
      <TabVisibilityGuard />
      <ExperienceContext.Provider
        value={{
          masked,
          togglePrivacy,
          setMasked,
          showToast,
          wallets: activeWallets,
          activeWalletId: resolvedActiveId,
          setActiveWalletId,
          setWalletFlipOrigin,
          consumeWalletFlipOrigin,
        }}
      >
        {children}
        <ToastBanner message={toast} />
      </ExperienceContext.Provider>
    </MotionConfig>
  );
}

export function useOptionalExperience() {
  return useContext(ExperienceContext);
}

export function useExperience() {
  const ctx = useContext(ExperienceContext);
  if (!ctx) throw new Error("useExperience must be used inside ExperienceProvider");
  return ctx;
}

export function usePrivacy() {
  const { masked, togglePrivacy, setMasked } = useExperience();
  return { masked, togglePrivacy, setMasked };
}

export function useToast() {
  const { showToast } = useExperience();
  return { showToast };
}

export function useWalletDesk() {
  const { wallets, activeWalletId, setActiveWalletId, setWalletFlipOrigin, consumeWalletFlipOrigin } =
    useExperience();
  return { wallets, activeWalletId, setActiveWalletId, setWalletFlipOrigin, consumeWalletFlipOrigin };
}
