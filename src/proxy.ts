import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { readEnv } from "@/lib/env";
import { authCookieOptions } from "@/lib/supabase/server";
import { accountDestination } from "@/modules/account/auth/redirect";

export async function proxy(request: NextRequest) {
  const env = readEnv();
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self'${dev ? " 'unsafe-inline'" : ` 'nonce-${nonce}'`}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);

  let response = NextResponse.next({ request: { headers } });
  const hasSessionCookie = request.cookies.getAll().some(({ name }) =>
    /^sb-.+-auth-token(?:\.\d+)?$/.test(name),
  );
  const privatePage = accountDestination(request.nextUrl.pathname, "") !== "";

  if (privatePage && !hasSessionCookie) {
    const login = new URL("/login", env?.appOrigin ?? request.url);
    login.searchParams.set("next", request.nextUrl.pathname);
    response = NextResponse.redirect(login);
  } else if (env && hasSessionCookie) {
    const client = createServerClient(env.supabaseUrl, env.publishableKey, {
      cookieOptions: authCookieOptions(env.secureCookies),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values, cacheHeaders) {
          for (const { name, value } of values) request.cookies.set(name, value);
          headers.set("cookie", request.headers.get("cookie") ?? "");
          response = NextResponse.next({ request: { headers } });
          for (const [name, value] of Object.entries(cacheHeaders ?? {})) response.headers.set(name, value);
          for (const { name, value, options } of values) response.cookies.set(name, value, options);
        },
      },
    });
    await client.auth.getClaims();
  }

  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (env?.secureCookies) response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|manifest.webmanifest|icon.png|favicon.ico|icons/|sw\\.js|offline\\.(?:html|css)).*)"],
};
