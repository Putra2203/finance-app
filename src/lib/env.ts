import { z } from "zod";

function isLoopback(host: string) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(host);
}

const serviceUrl = z.url().transform((value) => new URL(value)).refine(
  (url) => !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash
    && (url.protocol === "https:" || (url.protocol === "http:" && isLoopback(url.hostname))),
);

const publicKey = z.string().max(1024).refine((value) => {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true;
  const [, payload, signature] = value.split(".");
  if (!payload || !signature || value.split(".").length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()).role === "anon";
  } catch {
    return false;
  }
});

const environment = z.object({
  APP_ORIGIN: serviceUrl,
  NEXT_PUBLIC_SUPABASE_URL: serviceUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
});

export function readEnv(source: Record<string, string | undefined> = process.env) {
  const result = environment.safeParse(source);
  if (!result.success) return null;

  const values = result.data;
  return {
    appOrigin: values.APP_ORIGIN.origin,
    supabaseUrl: values.NEXT_PUBLIC_SUPABASE_URL.origin,
    publishableKey: values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    secureCookies: values.APP_ORIGIN.protocol === "https:",
  };
}
