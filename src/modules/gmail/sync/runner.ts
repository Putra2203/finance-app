import { providers, type Provider, type SyncConfig, type Trigger } from "../contracts";
import type { GmailEnv } from "../env";
import { open, seal, tokenContext } from "../oauth/crypto";
import { GoogleError, refresh, refreshExpiry } from "../oauth/google";
import { identify, liveAdapters, normalizedSource, type Adapters } from "../parsers/providers";
import { GmailDbError, type WorkerRpc } from "../server";
import { gmailTransport, type GmailTransport } from "./transport";

type Cursor = {
  phase?: "backfill" | "recovery" | "history";
  start?: string;
  high?: string;
  coveredAt?: string;
  sampleAt?: string;
  page?: string;
  done?: string[];
  gapFrom?: string;
};
type Claimed = {
  outcome: "claimed"; ownerId: string; id: string; subject: string; generation: string; lease: string;
  credential: string; config: SyncConfig; cursor: Cursor;
};
type Skip = { outcome: "idle" | "active" | "throttled" | "not_connected" | "expired" | "no_providers"; nextDueAt?: string };
type Retry = { messageId: string; provider: Provider };
const day = 86_400_000;
const perRun = 10;
const jakartaDate = (date: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(date);
const startOf = (date: string) => Date.parse(`${date}T00:00:00+07:00`);

export function backfillQuery(config: SyncConfig, start: string) {
  const terms = providers.flatMap(provider => {
    const settings = config.providers[provider];
    if (!settings?.enabled || !settings.sender || !settings.subject) return [];
    return [`(from:${settings.sender} subject:"${settings.subject}")`];
  });
  // Gmail uses Pacific time for bare dates. Epoch seconds express the Jakarta cutoff.
  return `after:${Math.floor(startOf(start) / 1000) - 1} {${terms.join(" ")}}`;
}

async function authorize(env: GmailEnv, claim: Claimed, signal: AbortSignal, rotate: (credential: string, expiry: string | null) => Promise<unknown>) {
  const context = tokenContext(claim.ownerId, claim.id);
  let credential: string;
  try {
    credential = open(env, claim.credential, context);
  } catch {
    throw new GoogleError("credential_unreadable");
  }
  const token = await refresh(env, credential, signal);
  if (token.refresh_token || !claim.credential.startsWith(env.keyVersion + ".")) {
    await rotate(seal(env, token.refresh_token ?? credential, context), refreshExpiry(token));
  }
  return gmailTransport(token.access_token, signal);
}

export async function runSync(worker: WorkerRpc, env: GmailEnv, owner: string | null, trigger: Trigger, options: {
  adapters?: Adapters;
  transport?: (claim: Claimed, signal: AbortSignal) => Promise<GmailTransport>;
} = {}) {
  const result = await worker<Claimed | Skip>("claim", owner, { trigger });
  if (result.outcome !== "claimed") return result;
  const claim: Claimed = result;
  const signal = AbortSignal.timeout(21_000);
  const adapters = options.adapters ?? liveAdapters;
  const routeNow = new Date();
  const start = claim.config.importStart ?? jakartaDate(routeNow);
  let cursor = claim.cursor;
  let processed = 0;

  function work<T>(operation: string, data: object = {}) {
    return worker<T>(operation, claim.ownerId, { generation: claim.generation, lease: claim.lease, ...data });
  }
  function finish(outcome: string, reason?: string, retrySeconds?: number) {
    return work<{ outcome: string; imported: number; review: number; duplicates: number; parseFailures: number }>(
      "finish", { outcome, reason, retrySeconds });
  }
  async function save(next: Cursor) {
    await work("checkpoint", { cursor: next });
    cursor = next;
  }

  try {
    const client = options.transport ? await options.transport(claim, signal) : await authorize(env, claim, signal,
      (credential, tokenExpiresAt) => work("rotate", { credential, tokenExpiresAt }));
    if (!cursor.phase) {
      const high = (await client.profile()).historyId;
      await save({ phase: "backfill", high, start, sampleAt: routeNow.toISOString() });
    }

    async function inspect(id: string, retryProvider?: Provider) {
      signal.throwIfAborted();
      let metadata;
      try {
        metadata = await client.message(id);
      } catch (error) {
        // An oversized or malformed header response cannot establish a candidate.
        if (!(error instanceof GoogleError && error.code === "response_too_large")) throw error;
        if (retryProvider) await work("retry_failed", { messageId: id });
        return;
      }
      if (!metadata || metadata.id !== id || Number(metadata.internalDate) < startOf(start)) {
        if (retryProvider) await work("retry_failed", { messageId: id });
        return;
      }
      const provider = identify(metadata, claim.config);
      if (!provider || (retryProvider && provider !== retryProvider)) {
        if (retryProvider) await work("retry_failed", { messageId: id });
        return;
      }
      const adapter = adapters[provider];
      let source;
      if (adapter.requiresBody) {
        try {
          const full = await client.message(id, true);
          if (full?.id !== id || identify(full, claim.config) !== provider) throw new GoogleError("body_unavailable");
          source = normalizedSource(provider, full, claim.config.providers[provider], adapter, {
            allProviders: claim.config.providers,
            autoPost: env.autoPost,
          });
        } catch (error) {
          if (error instanceof GoogleError && !["body_unavailable", "response_too_large"].includes(error.code)) throw error;
          source = { provider, messageId: id, version: adapter.version, reason: "parser_failure",
            details: { receivedAt: new Date(Number(metadata.internalDate)).toISOString() } };
        }
      } else {
        source = normalizedSource(provider, metadata, claim.config.providers[provider], adapter, {
          allProviders: claim.config.providers,
          autoPost: env.autoPost,
        });
      }
      await work("ingest", { source });
    }

    for (const retry of await work<Retry[]>("retry")) {
      await inspect(retry.messageId, retry.provider);
      processed++;
    }

    if (cursor.phase === "history" && !cursor.sampleAt) await save({ ...cursor, sampleAt: routeNow.toISOString() });
    const history = cursor.phase === "history";
    async function readPage() {
      if (history) {
        const result = await client.history(cursor.high!, cursor.page);
        const ids = result.history.flatMap(record => record.messagesAdded.map(entry => entry.message.id));
        if (ids.length > 500) throw new GoogleError("response_too_large", 200);
        return { ids: [...new Set(ids)], next: result.nextPageToken, high: result.historyId } as const;
      }
      const result = await client.search(backfillQuery(claim.config, cursor.start!), cursor.page);
      return { ids: result.messages.map(entry => entry.id), next: result.nextPageToken, high: cursor.high! } as const;
    }

    let page;
    try {
      page = await readPage();
    } catch (error) {
      if (!(error instanceof GoogleError)) throw error;
      if (cursor.page && (error.status === 400 || (!history && error.status === 404))) {
        await save({ ...cursor, page: undefined, done: undefined });
        return await finish("partial", "page_reset");
      }
      if (history && (error.status === 404 || error.code === "response_too_large")) {
        const coveredAt = cursor.coveredAt ?? routeNow.toISOString();
        const recoveryStart = jakartaDate(new Date(Date.parse(coveredAt) - day));
        const gapFrom = cursor.gapFrom ?? coveredAt;
        const high = (await client.profile()).historyId;
        await save({ phase: "recovery", high, coveredAt, sampleAt: routeNow.toISOString(), gapFrom,
          start: recoveryStart > start ? recoveryStart : start });
        return await finish("partial", "history_recovery");
      }
      throw error;
    }

    const done = new Set(cursor.done ?? []);
    for (const id of page.ids) {
      if (done.has(id)) continue;
      if (processed >= perRun || signal.aborted) return await finish("partial", "page_pending");
      await inspect(id);
      processed++;
      done.add(id);
      // Source verdict is already durable. A crash between these two writes safely replays that ID.
      await save({ ...cursor, done: [...done] });
    }
    if (page.next) {
      await save({ ...cursor, page: page.next, done: undefined });
      return await finish("partial", "page_pending");
    }
    if (!history) {
      await save({ phase: "history", high: cursor.high, coveredAt: cursor.sampleAt, gapFrom: cursor.gapFrom });
      return await finish("partial", "history_catchup");
    }
    await save({ phase: "history", high: page.high, coveredAt: cursor.sampleAt });
    return await finish("success");
  } catch (error) {
    if (error instanceof GmailDbError && ["stale_lease", "forbidden"].includes(error.code)) return { outcome: "superseded" };
    const reason = error instanceof GoogleError ? error.code : signal.aborted ? "timeout" : "unavailable";
    const status = ["reauthorize", "scope_mismatch", "gmail_permission"].includes(reason) ? "expired"
      : reason === "timeout" && signal.aborted && processed > 0 ? "partial" : "failed";
    try {
      return await finish(status, reason, error instanceof GoogleError ? error.retrySeconds : undefined);
    } catch (finishError) {
      if (finishError instanceof GmailDbError && ["stale_lease", "forbidden"].includes(finishError.code)) return { outcome: "superseded" };
      throw finishError;
    }
  }
}
