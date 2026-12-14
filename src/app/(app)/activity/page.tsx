import { gmailEnv } from "@/modules/gmail/env";
import { ownerRpc } from "@/modules/gmail/server";
import type { Health, ReviewItem, Run } from "@/modules/gmail/contracts";
import { SyncPane } from "@/modules/gmail/review/sync-pane";
import { ActivityPane } from "@/modules/ledger/activity/activity-pane";
import { filtersSchema } from "@/modules/ledger/domain/contracts";
import { listTransactions, readLedger, LedgerError } from "@/modules/ledger/domain/views";
import { localInput } from "@/modules/ledger/domain/presentation";
import { requireAccount } from "@/modules/account/auth/session";

export const metadata = { title: "Activity" };

export default async function Activity({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { client, account } = await requireAccount();
  const query = await searchParams;
  if (query.tab === "sync") {
    const env = gmailEnv();
    const [health, runs, queue, wallets, categories] = await Promise.all([
      ownerRpc<Health>(client, "status"), ownerRpc<Run[]>(client, "runs"), ownerRpc<ReviewItem[]>(client, "review"),
      readLedger(client, "wallets"), readLedger(client, "categories"),
    ]);
    return <SyncPane
      initial={{ ...health, enabled: Boolean(env), scheduled: Boolean(env?.scheduled && env) }} runs={runs} queue={queue}
      wallets={wallets.wallets} categories={categories} timeZone={account.settings.timezone} locale={account.settings.locale}
      oauth={typeof query.gmail === "string" ? query.gmail : undefined} />;
  }
  const data = Object.fromEntries(Object.entries(query).filter(([, value]) => typeof value === "string" && value));
  const parsed = filtersSchema.safeParse(data);
  const filters = parsed.success ? parsed.data : {};
  const tab = query.tab === "wallets" ? "wallets" : "transactions";
  const entry = query.entry === "transfer" || query.entry === "add" ? query.entry : undefined;
  const { timezone, locale } = account.settings;
  const [list, categories, page] = await Promise.all([
    readLedger(client, "wallets"),
    readLedger(client, "categories"),
    tab === "transactions" ? listTransactions(client, filters).catch((error: unknown) => {
      if (!(error instanceof LedgerError) || error.code !== "invalid_input") throw error;
      return listTransactions(client, { ...filters, cursor: undefined });
    }) : { items: [], nextCursor: undefined },
  ]);
  return (
    <>
      {!parsed.success && <p className="form-note form-error mb-3" role="alert">Invalid filter parameters. Showing unfiltered history.</p>}
      <ActivityPane key={JSON.stringify([tab, filters, entry])} initialEntry={entry} tab={tab} list={list} categories={categories}
        transactions={page.items} nextCursor={page.nextCursor} filters={filters}
        locale={locale} timeZone={timezone} today={localInput(new Date(), timezone).slice(0, 10)} />
    </>
  );
}
