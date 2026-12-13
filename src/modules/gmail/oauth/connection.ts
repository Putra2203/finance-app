import { z } from "zod";
import type { GmailEnv } from "../env";
import { workerRpc } from "../server";
import { hash, nonce, open, seal, tokenContext } from "./crypto";
import { authorizationUrl, exchangeCode, GoogleError, refresh, refreshExpiry, revoke, verifiedSubject } from "./google";
import { gmailTransport } from "../sync/transport";

export const oauthCookie = "compound_gmail_oauth";
const checkState = z.string().regex(/^[\w-]{43}$/);
type Pending = {
  proof: string; id: string; attempt: string; generation: string; state: string;
  subject: string | null; credential: string | null; tokenExpiresAt: string | null;
};

export async function startConnection(env: GmailEnv, owner: string) {
  const state = nonce();
  const binding = nonce();
  const verifier = nonce();
  const oidcNonce = nonce();
  const digest = hash(`${state}.${binding}`);
  await workerRpc(env)("oauth_start", owner, {
    digest, proof: seal(env, JSON.stringify({ verifier, oidcNonce }), `state:${owner}:${digest}`),
  });
  return { binding, url: authorizationUrl(env, state, verifier, oidcNonce) };
}

export async function finishConnection(env: GmailEnv, owner: string, params: URLSearchParams, binding: string | undefined) {
  const state = params.get("state");
  if (!checkState.safeParse(state).success || !checkState.safeParse(binding).success
    || params.getAll("state").length !== 1) throw new GoogleError("invalid_state");
  const digest = hash(`${state}.${binding}`);
  const worker = workerRpc(env);
  const pending = await worker<Pending>("oauth_take", owner, { digest });
  if (params.has("error")) throw new GoogleError("consent_declined");
  const code = params.get("code");
  if (!code || code.length > 2048 || params.getAll("code").length !== 1) throw new GoogleError("invalid_state");

  const proof = z.object({ verifier: checkState, oidcNonce: checkState }).parse(
    JSON.parse(open(env, pending.proof, `state:${owner}:${digest}`)),
  );
  const token = await exchangeCode(env, code, proof.verifier);
  const subject = await verifiedSubject(token.id_token, env.clientId, proof.oidcNonce);
  if (pending.subject && pending.subject !== subject) throw new GoogleError("mailbox_changed");
  const profile = await gmailTransport(token.access_token).profile();

  const context = tokenContext(owner, pending.id);
  let plaintext = token.refresh_token;
  let tokenExpiresAt = refreshExpiry(token);
  if (!plaintext) {
    if (pending.state !== "connected" || !pending.credential || pending.subject !== subject
      || (pending.tokenExpiresAt && Date.parse(pending.tokenExpiresAt) <= Date.now())) throw new GoogleError("offline_access_required");
    plaintext = open(env, pending.credential, context);
    const existing = await refresh(env, plaintext);
    plaintext = existing.refresh_token ?? plaintext;
    tokenExpiresAt = refreshExpiry(existing) ?? pending.tokenExpiresAt;
  }

  await worker("oauth_finish", owner, {
    generation: pending.generation, attempt: pending.attempt, subject, email: profile.emailAddress,
    credential: seal(env, plaintext, context), tokenExpiresAt,
  });
}

export async function disconnect(worker: ReturnType<typeof workerRpc>, env: GmailEnv | null, owner: string) {
  const prior = await worker<{ id?: string; generation?: string; credential?: string | null }>("disconnect_begin", owner);
  if (!prior.id || !prior.generation) return { manualRevocation: false };

  let manualRevocation = !prior.credential || !env;
  if (prior.credential && env) {
    try {
      await revoke(open(env, prior.credential, tokenContext(owner, prior.id)));
    } catch {
      manualRevocation = true;
    }
  }
  await worker("disconnect_finish", owner, { generation: prior.generation });
  return { manualRevocation };
}
