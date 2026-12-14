"use client";

import { usePathname, useRouter } from "next/navigation";
import { WalletStack } from "@/modules/ledger/wallets/wallet-stack";
import { usePrivacy, useWalletDesk } from "./experience-context";

/**
 * Desktop persistent wallet desk pane (>= 800px).
 * Hosts the full physical ISO 1.586 WalletStack backed by real SSR ledger wallets.
 */
export function WalletDeskPane() {
  const pathname = usePathname();
  const router = useRouter();
  const { wallets, activeWalletId, setActiveWalletId } = useWalletDesk();
  const { masked } = usePrivacy();

  return (
    <aside className="b-deskpane" aria-label="Wallet desk">
      <WalletStack
        wallets={wallets}
        activeWalletId={activeWalletId}
        masked={masked}
        onSelectWallet={(id) => {
          setActiveWalletId(id);
          if (pathname.startsWith("/activity/wallets/")) {
            router.push(`/activity/wallets/${id}`);
          }
        }}
        onOpenWallet={(wallet) => {
          setActiveWalletId(wallet.id);
          router.push(`/activity/wallets/${wallet.id}`);
        }}
      />
    </aside>
  );
}
