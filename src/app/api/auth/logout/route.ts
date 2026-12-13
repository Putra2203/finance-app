import { deviceCookie, unbindNotificationDevice } from "@/modules/notifications/server/http";
import { apiError, jsonData, requireSameOrigin } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/account/auth/session";

export async function POST(request: Request) {
  const rejected = requireSameOrigin(request);
  if (rejected) return rejected;

  const session = await getSession();
  const client = session.status === "active" ? session.client : await createSupabaseServerClient();
  if (!client) return apiError(503, "configuration", "Layanan akun belum dikonfigurasi.");

  if (session.status === "active") {
    try { await unbindNotificationDevice(client); }
    catch { return apiError(503, "device_unbind", "Perangkat push belum dapat dilepas. Coba keluar lagi."); }
    const { error } = await client.rpc("record_my_auth_event", { event: "auth.logout" });
    if (error) console.error("Could not record owner logout audit", { code: error.code });
  }
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) return apiError(503, "unavailable", "Tidak dapat keluar. Coba lagi.");
  const response = jsonData({ redirectTo: "/login" });
  response.cookies.delete(deviceCookie);
  return response;
}
