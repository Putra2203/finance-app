import { Card } from "@/components/ui/primitives";
import { requireAccount } from "@/modules/account/auth/session";
import { SettingsCard } from "@/modules/account/settings/account-form";

export const metadata = { title: "Profil" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { account, email } = await requireAccount();
  const { saved } = await searchParams;

  return (
    <div className="view">
      {saved === "profile" && <p className="form-note" role="status">Profil tersimpan.</p>}
      <Card><h2>Akun pemilik</h2><p className="subtle wrap-anywhere">{email}</p></Card>
      <SettingsCard account={account} group="profile" title="Edit profil" />
    </div>
  );
}
