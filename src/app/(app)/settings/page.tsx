import Link from "next/link";
import { Bell, ChevronRight, Mail, UserRound } from "lucide-react";
import { Surface } from "@/components/ui/wallet-primitives";
import { LogoutButton } from "@/modules/account/auth/logout-button";
import { requireAccount } from "@/modules/account/auth/session";
import { InstallHelp } from "@/modules/pwa/runtime";
import { SettingsCard } from "@/modules/account/settings/account-form";
import { PrivacyCard } from "@/modules/account/settings/privacy-card";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { account, email } = await requireAccount();
  const { saved } = await searchParams;
  const savedSettings = ["preferences", "income", "budget", "opening", "goals"].includes(saved ?? "");

  return (
    <div className="grid gap-4">
      {savedSettings && (
        <p className="form-note" role="status">
          Settings saved.
        </p>
      )}

      <Surface className="grid gap-1">
        <Link href="/profile" className="row">
          <span className="icon-well">
            <UserRound size={18} aria-hidden="true" />
          </span>
          <span className="row-copy">
            <b>{account.profile.displayName}</b>
            <small className="wrap-anywhere">{email}</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
        <Link href="/activity?tab=sync" className="row">
          <span className="icon-well">
            <Mail size={18} aria-hidden="true" />
          </span>
          <span className="row-copy">
            <b>Gmail connection</b>
            <small>Read-only transaction sync, filters, and review queue</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
        <Link href="/notifications?view=settings" className="row">
          <span className="icon-well">
            <Bell size={18} aria-hidden="true" />
          </span>
          <span className="row-copy">
            <b>Notifications &amp; Web Push devices</b>
            <small>Quiet hours, privacy previews, and enrolled devices</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      </Surface>

      <PrivacyCard />

      <SettingsCard account={account} group="preferences" title="Regional &amp; display" />
      <SettingsCard account={account} group="income" title="Income &amp; payday" />
      <SettingsCard account={account} group="budget" title="Budget defaults" />
      <SettingsCard
        account={account}
        group="opening"
        title="Opening fund draft"
        description="Confirm per-wallet balances and protection directly inside Wallets."
      />
      <SettingsCard account={account} group="goals" title="Goal defaults" />

      <InstallHelp />
      <LogoutButton />

      <p className="px-1 text-xs leading-relaxed text-[var(--mute)]">
        Wallet cards are visual representations of wallet accounts, not payment cards. Compound is not
        affiliated with any bank or wallet provider.
      </p>
    </div>
  );
}
