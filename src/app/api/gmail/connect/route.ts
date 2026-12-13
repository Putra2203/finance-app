import { jsonData } from "@/lib/http";
import { authorizedGmail } from "@/modules/gmail/http";
import { oauthCookie, startConnection } from "@/modules/gmail/oauth/connection";

export async function POST(request: Request) {
  return authorizedGmail(request, async (env, owner) => {
    const { binding, url } = await startConnection(env, owner);
    const response = jsonData({ url });
    response.cookies.set(oauthCookie, binding, { httpOnly: true, secure: env.secureCookies, sameSite: "lax",
      maxAge: 600, path: "/api/gmail/callback" });
    return response;
  });
}
