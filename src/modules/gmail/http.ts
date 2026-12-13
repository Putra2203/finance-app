import { apiError, requireSameOrigin } from "@/lib/http";
import type { AccountClient } from "@/lib/supabase/server";
import { getSession, sessionError } from "@/modules/account/auth/session";
import { gmailEnv } from "./env";
import { GmailDbError } from "./server";

const errors: Record<string, string> = {
  invalid_config: "Periksa tanggal impor, interval, dompet, dan filter penyedia.",
  already_resolved: "Email ini sudah ditinjau. Muat ulang daftar.",
  invalid_match: "Pilih dua sumber yang berbeda untuk transfer yang sama.",
  not_found: "Catatan tidak ditemukan.",
  not_connected: "Hubungkan Gmail dan aktifkan penyedia untuk mencoba lagi.",
  opening_cutoff: "Waktu transaksi harus setelah waktu pengamatan saldo awal dompet terkait.",
  wallet_archived: "Pilih dompet yang masih aktif.",
  invalid_wallet: "Periksa dompet sumber dan tujuan.",
  invalid_category: "Periksa kategori transaksi.",
  invalid_input: "Periksa rincian transaksi.",
  future_instant: "Waktu transaksi belum terjadi.",
  connection_busy: "Gmail sedang mengubah sambungan. Coba lagi sebentar.",
};

export function gmailError(error: unknown) {
  const code = error instanceof GmailDbError ? error.code : "unavailable";
  if (!Object.hasOwn(errors, code)) return apiError(503, "unavailable", "Layanan Gmail belum tersedia. Coba lagi.");
  return apiError(code === "not_found" ? 404 : ["already_resolved", "connection_busy"].includes(code) ? 409 : 422, code, errors[code]);
}

export async function ownerRoute<T>(work: (client: AccountClient) => Promise<T>, request?: Request) {
  if (request) {
    const rejection = requireSameOrigin(request);
    if (rejection) return rejection;
  }
  const session = await getSession();
  if (session.status !== "active") return sessionError(session.status);
  try {
    return await work(session.client);
  } catch (error) {
    return gmailError(error);
  }
}

export function unavailableGmail() {
  return apiError(503, "gmail_disabled", "Akses Gmail belum diaktifkan.");
}

export async function authorizedGmail(request: Request, handler: (env: NonNullable<ReturnType<typeof gmailEnv>>, owner: string) => Promise<Response>) {
  const rejection = requireSameOrigin(request);
  if (rejection) return rejection;
  const session = await getSession();
  if (session.status !== "active") return sessionError(session.status);
  const env = gmailEnv();
  if (!env) return unavailableGmail();
  try {
    return await handler(env, session.account.profile.id);
  } catch (error) {
    return gmailError(error);
  }
}
