import { apiError, jsonData } from "@/lib/http";
import { accountSchema } from "./schema";
import { persistTheme } from "./theme";

export async function settingsResponse(data: unknown, error: { code: string } | null, updateTheme = false) {
  if (error) {
    if (error.code === "42501") return apiError(403, "forbidden", "Akun ini tidak memiliki akses.");
    if (["22003", "22023", "23514", "22P02"].includes(error.code)) {
      return apiError(422, "invalid_input", "Periksa isian atau muat ulang halaman untuk melanjutkan.");
    }
    return apiError(503, "unavailable", "Perubahan belum tersimpan. Coba lagi.");
  }

  const parsed = accountSchema.safeParse(data);
  if (!parsed.success) return apiError(503, "unavailable", "Layanan akun belum tersedia.");
  if (updateTheme) await persistTheme(parsed.data.settings.theme);
  return jsonData(parsed.data);
}
