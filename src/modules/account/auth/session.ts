import { cache } from "react";
import { redirect } from "next/navigation";
import { apiError } from "@/lib/http";
import { createSupabaseServerClient, type AccountClient } from "@/lib/supabase/server";
import { accountSchema } from "@/modules/account/settings/schema";

export async function fetchAccount(client: AccountClient) {
  const { data, error } = await client.rpc("get_my_account");
  if (error) return { status: "unavailable" as const };
  if (!data) return { status: "forbidden" as const };
  const parsed = accountSchema.safeParse(data);
  if (!parsed.success) return { status: "unavailable" as const };
  return { status: "active" as const, account: parsed.data };
}

export const getSession = cache(async () => {
  const client = await createSupabaseServerClient();
  if (!client) return { status: "configuration" as const };
  const { data, error } = await client.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError" && (!error.status || error.status >= 500)) {
    return { status: "unavailable" as const };
  }
  if (!data.user) return { status: "unauthenticated" as const };

  const result = await fetchAccount(client);
  if (result.status !== "active") return result;
  return { ...result, client, email: data.user.email ?? "" };
});

export async function requireAccount() {
  const session = await getSession();
  if (session.status === "active") return session;
  if (session.status === "unavailable") throw new Error("Account service unavailable");
  redirect(session.status === "forbidden" ? "/login?access=denied" : "/login");
}

export function sessionError(status: Exclude<Awaited<ReturnType<typeof getSession>>["status"], "active">) {
  if (status === "unauthenticated") return apiError(401, status, "Silakan masuk untuk melanjutkan.");
  if (status === "forbidden") return apiError(403, status, "Akun ini tidak memiliki akses.");
  return apiError(503, status, "Layanan akun belum tersedia.");
}
