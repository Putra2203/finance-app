import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { readEnv } from "@/lib/env";

export function authCookieOptions(secure: boolean) {
  return { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
}

export async function createSupabaseServerClient() {
  const env = readEnv();
  if (!env) return null;
  const store = await cookies();

  return createServerClient(env.supabaseUrl, env.publishableKey, {
    cookieOptions: authCookieOptions(env.secureCookies),
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies. Proxy refreshes them before rendering.
        }
      },
    },
  });
}

export type AccountClient = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
