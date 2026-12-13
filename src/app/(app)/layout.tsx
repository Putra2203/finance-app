import { NotificationRuntime, ProtectedPageRecovery } from "@/modules/notifications/client/badge";
import { FinancialQueryProvider } from "@/components/financial-query";
import { AppShell } from "@/components/shell";
import { gmailEnv } from "@/modules/gmail/env";
import { GmailAppOpen } from "@/modules/gmail/sync/app-open";
import { requireAccount } from "@/modules/account/auth/session";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { account, email } = await requireAccount();
  const now = new Date();
  const { locale, timezone: timeZone } = account.settings;
  const date = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone }).format(now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(now));
  const greeting = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";

  return <FinancialQueryProvider><NotificationRuntime><ProtectedPageRecovery />{gmailEnv() && <GmailAppOpen />}<AppShell displayName={account.profile.displayName} email={email} date={date} greeting={greeting}>{children}</AppShell></NotificationRuntime></FinancialQueryProvider>;
}
