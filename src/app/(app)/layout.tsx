import { NotificationRuntime, ProtectedPageRecovery } from "@/modules/notifications/client/badge";
import { FinancialQueryProvider } from "@/components/financial-query";
import { AppShell } from "@/components/shell";
import { ExperienceProvider } from "@/components/shell/experience-context";
import { gmailEnv } from "@/modules/gmail/env";
import { GmailAppOpen } from "@/modules/gmail/sync/app-open";
import { requireAccount } from "@/modules/account/auth/session";
import { readLedger } from "@/modules/ledger/domain/views";
import { formatDate } from "@/modules/account/settings/format";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { account, email, client } = await requireAccount();
  const now = new Date();
  const timeZone = account.settings.timezone || "Asia/Jakarta";
  const date = formatDate(now, timeZone, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(now),
  );
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const walletList = await readLedger(client, "wallets").catch(() => ({ wallets: [] }));

  return (
    <FinancialQueryProvider>
      <NotificationRuntime>
        <ProtectedPageRecovery />
        {gmailEnv() && <GmailAppOpen />}
        <ExperienceProvider initialWallets={walletList.wallets}>
          <AppShell displayName={account.profile.displayName} email={email} date={date} greeting={greeting}>
            {children}
          </AppShell>
        </ExperienceProvider>
      </NotificationRuntime>
    </FinancialQueryProvider>
  );
}
