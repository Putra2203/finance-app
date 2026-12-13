import { createPublicKey, verify } from "node:crypto";
import { z } from "zod";
import type { GmailEnv } from "../env";
import { equal, hash } from "./crypto";

export const readonlyScope = "https://www.googleapis.com/auth/gmail.readonly";
const tokenUrl = "https://oauth2.googleapis.com/token";
const googleKeysUrl = "https://www.googleapis.com/oauth2/v3/certs";
const oauthScopes = new Set([readonlyScope, "openid"]);

export class GoogleError extends Error {
  constructor(readonly code: string, readonly status = 0, readonly retrySeconds = 0) { super(code); }
}

const object = z.record(z.string(), z.unknown());
const errorFields = z.object({
  error: z.union([z.string(), z.object({ errors: z.array(z.object({ reason: z.string() })).optional() })]),
});
const tokenSchema = z.object({
  access_token: z.string().min(1).max(4096),
  token_type: z.string().regex(/^bearer$/i),
  expires_in: z.number().int().positive(),
  scope: z.string().optional(),
  refresh_token: z.string().min(1).max(4096).optional(),
  refresh_token_expires_in: z.number().int().positive().max(315360000).optional(),
  id_token: z.string().max(8192).optional(),
});
export type GoogleToken = z.infer<typeof tokenSchema>;

export function validateScope(scopes: string | undefined, initial: boolean) {
  if (scopes === undefined && !initial) return;
  const granted = (scopes ?? "").trim().split(/\s+/);
  if (!granted.includes(readonlyScope) || (initial && !granted.includes("openid"))
    || granted.some(scope => !oauthScopes.has(scope))) throw new GoogleError("scope_mismatch");
}

export function refreshExpiry(token: GoogleToken) {
  return token.refresh_token_expires_in ? new Date(Date.now() + token.refresh_token_expires_in * 1000).toISOString() : null;
}

export function authorizationUrl(env: GmailEnv, state: string, verifier: string, nonce: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: env.clientId, redirect_uri: env.redirectUri, response_type: "code",
    scope: [...oauthScopes].join(" "), access_type: "offline", prompt: "consent select_account",
    state, nonce, code_challenge: hash(verifier), code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

function errorCode(payload: unknown, status: number) {
  const parsed = errorFields.safeParse(payload);
  const error = parsed.success ? parsed.data.error : null;
  if (error === "invalid_grant" || status === 401) return "reauthorize";
  if (error === "invalid_client") return "oauth_configuration";
  const reasons = error && typeof error === "object" ? error.errors?.map(item => item.reason) : [];
  if (status === 429 || reasons?.some(reason => ["rateLimitExceeded", "userRateLimitExceeded", "quotaExceeded", "dailyLimitExceeded"].includes(reason))) return "rate_limit";
  if (status === 403) return "gmail_permission";
  if (status === 404) return "not_found";
  if (status === 400) return "invalid_request";
  return "google_unavailable";
}

async function readBounded(response: Response, limit: number) {
  if (!response.body) return {};
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const item = await reader.read();
    if (item.done) break;
    size += item.value.length;
    if (size > limit) {
      await reader.cancel();
      throw new GoogleError("response_too_large", response.status);
    }
    chunks.push(item.value);
  }
  return size === 0 ? {} : JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

export async function requestGoogle(url: URL | string, init: RequestInit = {}, limit = 256_000) {
  const timeout = AbortSignal.timeout(5000);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  try {
    const response = await fetch(url, { ...init, signal, redirect: "error", cache: "no-store" });
    const payload = await readBounded(response, response.ok ? limit : 24_000).catch(error => {
      if (response.ok) throw error;
      return {};
    });
    if (!response.ok) {
      const retry = response.headers.get("retry-after");
      const seconds = retry && /^\d+$/.test(retry) ? Number(retry)
        : retry ? Math.ceil((Date.parse(retry) - Date.now()) / 1000) : 0;
      throw new GoogleError(errorCode(payload, response.status), response.status, Number.isFinite(seconds) ? Math.max(0, seconds) : 0);
    }
    return payload;
  } catch (error) {
    if (error instanceof GoogleError) throw error;
    throw new GoogleError(signal.aborted ? "timeout" : "network");
  }
}

async function tokenRequest(env: GmailEnv, values: Record<string, string>, signal?: AbortSignal) {
  const payload = await requestGoogle(tokenUrl, {
    method: "POST", body: new URLSearchParams({ client_id: env.clientId, client_secret: env.clientSecret, ...values }), signal,
  });
  const token = tokenSchema.safeParse(payload);
  if (!token.success) throw new GoogleError("invalid_token");
  validateScope(token.data.scope, values.grant_type === "authorization_code");
  return token.data;
}

export const exchangeCode = (env: GmailEnv, code: string, verifier: string) => tokenRequest(env,
  { grant_type: "authorization_code", redirect_uri: env.redirectUri, code, code_verifier: verifier });

export const refresh = (env: GmailEnv, refreshToken: string, signal?: AbortSignal) => tokenRequest(env,
  { grant_type: "refresh_token", refresh_token: refreshToken }, signal);

export async function revoke(refreshToken: string) {
  await requestGoogle("https://oauth2.googleapis.com/revoke", {
    method: "POST", body: new URLSearchParams({ token: refreshToken }),
  });
}

const tokenClaims = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(), azp: z.string().optional(), nonce: z.string(),
  sub: z.string().min(1).max(255), exp: z.number().int(), iat: z.number().int(),
});
const keySet = z.object({ keys: z.array(z.object({
  kid: z.string(), kty: z.literal("RSA"), n: z.string(), e: z.string(),
}).passthrough()).max(32) });

function jwtSection(section: string): unknown {
  if (!/^[\w-]+$/.test(section)) throw new Error();
  return JSON.parse(Buffer.from(section, "base64url").toString());
}

export async function verifiedSubject(token: string | undefined, clientId: string, nonce: string, loadKeys = () => requestGoogle(googleKeysUrl)) {
  try {
    if (!token) throw new Error();
    const [header, payload, signature, extra] = token.split(".");
    if (!signature || extra !== undefined) throw new Error();
    const parsed = z.object({ alg: z.literal("RS256"), kid: z.string() }).parse(jwtSection(header));
    const keys = keySet.parse(await loadKeys());
    const key = keys.keys.find(item => item.kid === parsed.kid);
    if (!key || !verify("RSA-SHA256", Buffer.from(`${header}.${payload}`),
      createPublicKey({ key, format: "jwk" }), Buffer.from(signature, "base64url"))) throw new Error();
    const claims = tokenClaims.parse(jwtSection(payload));
    const now = Math.floor(Date.now() / 1000);
    if (claims.aud !== clientId || (claims.azp && claims.azp !== clientId) || claims.exp <= now
      || claims.iat < now - 600 || claims.iat > now + 60 || !equal(claims.nonce, nonce)) throw new Error();
    return claims.sub;
  } catch {
    throw new GoogleError("invalid_identity");
  }
}

export async function gmailGet(path: string, query: URLSearchParams, accessToken: string, signal?: AbortSignal, limit?: number) {
  const url = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`);
  url.search = query.toString();
  const data = await requestGoogle(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal }, limit);
  const parsed = object.safeParse(data);
  if (!parsed.success) throw new GoogleError("invalid_response");
  return parsed.data;
}
