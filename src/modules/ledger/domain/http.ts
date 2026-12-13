import type { ZodType } from "zod";
import { apiError, jsonData, readJson, requireSameOrigin } from "@/lib/http";
import { getSession, sessionError } from "@/modules/account/auth/session";
import type { AccountClient } from "@/lib/supabase/server";
import { ledgerCommand, type Operation } from "./commands";
import { LedgerError } from "./views";
import { uuid } from "./contracts";

const errorCopy: Record<string, [number, string]> = {
  goal_inactive: [409, "Tujuan tidak aktif untuk tindakan ini."],
  goal_wallet_protected: [409, "Dompet masih terikat pada dana tujuan. Lepaskan alokasi atau arsipkan tujuan terlebih dahulu."],
  goal_wallet_ineligible: [422, "Pilih dompet kas yang memenuhi aturan tujuan."],
  goal_insufficient: [409, "Dana tersedia tidak mencukupi."],
  goal_has_funding: [409, "Pertahankan jenis dan dompet yang masih digunakan untuk tujuan ini."],
  goal_target_pending: [409, "Dana aktual belum mencapai target."],
  budget_exists: [409, "Anggaran sudah dibuat. Muat ulang untuk mengubahnya."],
  budget_changed: [409, "Anggaran berubah. Muat ulang sebelum mencoba lagi."],
  payday_required: [422, "Tentukan tanggal gajian sebelum memilih siklus gajian."],
  invalid_payment: [422, "Pilih pengeluaran aktif untuk dikaitkan."],
  payment_already_linked: [409, "Reservasi ini sudah memiliki pembayaran aktif."],
  reservation_closed: [409, "Reservasi ini sudah dibatalkan."],
  not_found: [404, "Catatan tidak ditemukan."],
  forbidden: [403, "Akun ini tidak memiliki akses."],
  invalid_input: [422, "Periksa nominal, dompet, kategori, dan waktu pencatatan."],
  future_instant: [422, "Waktu pencatatan belum terjadi."],
  idempotency_conflict: [409, "Permintaan ini sudah dipakai untuk data yang berbeda. Muat ulang sebelum mencoba lagi."],
  duplicate_name: [409, "Nama ini sudah digunakan."],
  wallet_archived: [409, "Dompet ini sudah diarsipkan."],
  wallet_has_balance: [409, "Dompet harus bersaldo nol sebelum diarsipkan."],
  opening_cutoff: [409, "Waktu transaksi harus setelah waktu pengamatan saldo awal pada setiap dompet terkait."],
  openings_confirmed: [409, "Saldo awal sudah dikonfirmasi."],
  opening_immutable: [409, "Gunakan penyesuaian saldo untuk mengoreksi saldo awal."],
  already_reversed: [409, "Pencatatan ini sudah dibalik."],
  fee_disposition: [409, "Tentukan apakah biaya transfer dipertahankan, dibalik, atau diganti."],
  edit_parent_fee: [409, "Ubah biaya dari detail transfer induk."],
  stale_reconciliation: [409, "Saldo pembanding berubah. Lakukan pemeriksaan ulang sebelum menyesuaikan saldo."],
  no_discrepancy: [409, "Saldo sudah cocok."],
};
export function ledgerErrorResponse(error: unknown) {
  const code = error instanceof LedgerError ? error.code : "unavailable";
  const copy = Object.hasOwn(errorCopy, code) ? errorCopy[code] : undefined;
  if (copy) return apiError(copy[0], code, copy[1]);
  return apiError(503, "unavailable", "Buku besar belum tersedia. Coba lagi.");
}

export function commandKey(request: Request) {
  const key = request.headers.get("idempotency-key");
  if (!key || !/^[a-zA-Z0-9._-]{1,128}$/.test(key)) return null;
  return key;
}

export async function ledgerReadRoute(read: (client: AccountClient) => Promise<Response>, id?: string) {
  const session = await getSession();
  if (session.status !== "active") return sessionError(session.status);
  if (id !== undefined && !uuid.safeParse(id).success) return apiError(404, "not_found", "Catatan tidak ditemukan.");
  try {
    return await read(session.client);
  } catch (error) {
    return ledgerErrorResponse(error);
  }
}

type Dispatch<T> = (body: T) => { operation: Operation; payload: object };

export async function ledgerWriteRoute<T>(request: Request, schema: ZodType<T>, dispatch: Dispatch<T>, options: {
  id?: string; status?: number;
} = {}) {
  const rejected = requireSameOrigin(request);
  if (rejected) return rejected;
  return ledgerReadRoute(async (client) => {
    const key = commandKey(request);
    if (!key) return apiError(422, "missing_idempotency_key", "Sertakan kunci permintaan yang valid.");
    const parsed = await readJson(request, schema);
    if ("response" in parsed) return parsed.response;
    const command = dispatch(parsed.data);
    const result = await ledgerCommand(client, key, command.operation, command.payload);
    return jsonData(result, options.status);
  }, options.id);
}
