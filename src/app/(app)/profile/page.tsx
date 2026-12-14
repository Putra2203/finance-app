import { Surface } from "@/components/ui/wallet-primitives";
import { requireAccount } from "@/modules/account/auth/session";
import { SettingsCard } from "@/modules/account/settings/account-form";

export const metadata = { title: "Profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { account, email } = await requireAccount();
  const { saved } = await searchParams;

  return (
    <div className="grid gap-4">
      {saved === "profile" && (
        <p className="form-note" role="status">
          Profile saved.
        </p>
      )}
      <Surface className="grid gap-1">
        <p className="eyebrow">Owner account</p>
        <p className="text-base font-medium text-[var(--ink)] wrap-anywhere">{email}</p>
      </Surface>
      <SettingsCard account={account} group="profile" title="Edit profile" />
    </div>
  );
}
