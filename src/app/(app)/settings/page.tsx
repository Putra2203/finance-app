import Link from "next/link";
import { ChevronRight, UserRound } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { LogoutButton } from "@/modules/account/auth/logout-button";
import { requireAccount } from "@/modules/account/auth/session";
import { InstallHelp } from "@/modules/pwa/runtime";
import { SettingsCard } from "@/modules/account/settings/account-form";

export const metadata = { title: "Pengaturan" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { account, email } = await requireAccount();
  const { saved } = await searchParams;
  const savedSettings = ["preferences", "income", "budget", "opening", "goals"].includes(saved ?? "");

  return (
    <div className="view">
      {savedSettings && <p className="form-note" role="status">Pengaturan tersimpan.</p>}
      <Card>
        <Link href="/profile" className="row">
          <span className="icon-well"><UserRound size={18} aria-hidden /></span>
          <span className="row-copy"><b>{account.profile.displayName}</b><small className="wrap-anywhere">{email}</small></span>
          <ChevronRight size={18} aria-hidden />
        </Link>
      </Card>
      <SettingsCard account={account} group="preferences" title="Preferensi" />
      <SettingsCard account={account} group="income" title="Pendapatan dan gajian" />
      <SettingsCard account={account} group="budget" title="Draf anggaran" />
      <SettingsCard account={account} group="opening" title="Draf dana awal" description="Konfirmasi saldo dan pembagian dana per dompet dilakukan pada tahap berikutnya." />
      <SettingsCard account={account} group="goals" title="Draf tujuan" />
      <InstallHelp />
      <LogoutButton />
    </div>
  );
}
