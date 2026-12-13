import { NextRequest, NextResponse } from "next/server";
import { readEnv } from "@/lib/env";
import { getSession } from "@/modules/account/auth/session";
import { gmailEnv } from "@/modules/gmail/env";
import { unavailableGmail } from "@/modules/gmail/http";
import { finishConnection, oauthCookie } from "@/modules/gmail/oauth/connection";
import { GoogleError } from "@/modules/gmail/oauth/google";
import { GmailDbError } from "@/modules/gmail/server";

export const maxDuration = 35;
const visible = new Set(["invalid_state", "consent_declined", "mailbox_changed", "offline_access_required"]);

export async function GET(request: NextRequest) {
  const base = readEnv();
  if (!base) return unavailableGmail();
  const env = gmailEnv();
  const session = await getSession();
  const destination = new URL(session.status === "active" ? "/activity?tab=sync" : "/login", base.appOrigin);
  let result = "unavailable";
  if (env && session.status === "active") {
    try {
      await finishConnection(env, session.account.profile.id, request.nextUrl.searchParams, request.cookies.get(oauthCookie)?.value);
      result = "connected";
    } catch (error) {
      const code = error instanceof GoogleError || error instanceof GmailDbError ? error.code : "";
      result = visible.has(code) ? code : "unavailable";
    }
    destination.searchParams.set("gmail", result);
  }
  const response = NextResponse.redirect(destination, {
    status: 303, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
  response.cookies.set(oauthCookie, "", { maxAge: 0, path: "/api/gmail/callback", httpOnly: true, secure: base.secureCookies, sameSite: "lax" });
  return response;
}
