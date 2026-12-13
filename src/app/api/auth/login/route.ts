import { apiError, jsonData, readJson, requireSameOrigin } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { accountDestination } from "@/modules/account/auth/redirect";
import { loginSchema } from "@/modules/account/auth/schema";
import { fetchAccount } from "@/modules/account/auth/session";
import { persistTheme } from "@/modules/account/settings/theme";

export async function POST(request: Request) {
  const rejected = requireSameOrigin(request);
  if (rejected) return rejected;
  const payload = await readJson(request, loginSchema);
  if ("response" in payload) return payload.response;

  const client = await createSupabaseServerClient();
  if (!client) return apiError(503, "configuration", "Layanan akun belum dikonfigurasi.");

  const { email, password, next } = payload.data;
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error?.status === 429) {
    const response = apiError(429, "rate_limited", "Coba lagi dalam beberapa menit.");
    response.headers.set("Retry-After", "60");
    return response;
  }
  if (error && (!error.status || error.status >= 500)) {
    return apiError(503, "unavailable", "Layanan akun belum tersedia.");
  }
  if (error) return apiError(401, "invalid_credentials", "Email atau kata sandi salah.");

  const result = await fetchAccount(client);
  if (result.status !== "active") {
    await client.auth.signOut({ scope: "local" });
    return result.status === "forbidden"
      ? apiError(401, "invalid_credentials", "Email atau kata sandi salah.")
      : apiError(503, "unavailable", "Layanan akun belum tersedia.");
  }

  const audit = await client.rpc("record_my_auth_event", { event: "auth.login" });
  if (audit.error) {
    await client.auth.signOut({ scope: "local" });
    return apiError(503, "unavailable", "Layanan akun belum tersedia.");
  }

  await persistTheme(result.account.settings.theme);
  const fallback = result.account.onboarding.completedAt ? "/home" : "/onboarding";
  return jsonData({ redirectTo: accountDestination(next, fallback) });
}
