import { readEnv } from "@/lib/env";

export type GmailEnv = NonNullable<ReturnType<typeof gmailEnv>>;

export function gmailEnv(source: NodeJS.ProcessEnv = process.env, allowDisabled = false) {
  const base = readEnv(source);
  const clientId = source.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = source.GOOGLE_OAUTH_CLIENT_SECRET;
  const serviceKey = source.SUPABASE_SERVICE_ROLE_KEY;
  const cronSecret = source.GMAIL_SYNC_SECRET;
  const keyVersion = source.GMAIL_TOKEN_KEY_VERSION ?? "1";
  const redirectUri = source.GOOGLE_OAUTH_REDIRECT_URI;
  if ((!allowDisabled && source.GMAIL_ENABLED !== "true") || !base || !clientId || !clientSecret || !serviceKey
    || !cronSecret || cronSecret.length < 32 || !/^[1-9][0-9]{0,3}$/.test(keyVersion)
    || redirectUri !== base.appOrigin + "/api/gmail/callback") return null;

  try {
    const values: unknown = JSON.parse(source.GMAIL_TOKEN_ENCRYPTION_KEYS ?? "{}");
    if (!values || typeof values !== "object" || Array.isArray(values)) return null;
    const keys = new Map<string, Buffer>();
    for (const [version, value] of Object.entries(values)) {
      if (!/^[1-9][0-9]{0,3}$/.test(version) || typeof value !== "string" || !/^[\w-]{43}$/.test(value)) return null;
      const key = Buffer.from(value, "base64url");
      if (key.length !== 32 || key.toString("base64url") !== value) return null;
      keys.set(version, key);
    }
    if (!keys.has(keyVersion)) return null;
    return { ...base, clientId, clientSecret, redirectUri, serviceKey, cronSecret, keyVersion, keys,
      scheduled: source.GMAIL_SCHEDULE_ENABLED === "true",
      autoPost: source.GMAIL_AUTO_POST_ENABLED !== "false" };
  } catch {
    return null;
  }
}
