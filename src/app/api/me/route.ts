import { jsonData } from "@/lib/http";
import { getSession, sessionError } from "@/modules/account/auth/session";

export async function GET() {
  const session = await getSession();
  if (session.status !== "active") return sessionError(session.status);
  return jsonData({
    ...session.account,
    profile: { ...session.account.profile, email: session.email },
  });
}
