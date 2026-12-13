import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { readEnv } from "@/lib/env";

const privateHeaders = { "Cache-Control": "private, no-store", Pragma: "no-cache", Expires: "0" };

export function jsonData<T>(data: T, status = 200, nextCursor?: string) {
  return NextResponse.json({ data, nextCursor }, { headers: privateHeaders, status });
}

export function apiError(status: number, code: string, message: string, fieldErrors?: Record<string, string[]>) {
  return NextResponse.json(
    { error: { code, message, requestId: crypto.randomUUID(), fieldErrors } },
    { status, headers: privateHeaders },
  );
}

export function requireSameOrigin(request: Request) {
  const env = readEnv();
  if (!env) return apiError(503, "configuration", "Layanan akun belum dikonfigurasi.");
  const expectedOrigin = localDevAlias(request, env.appOrigin) ?? env.appOrigin;
  if (request.headers.get("origin") !== expectedOrigin) {
    return apiError(403, "invalid_origin", "Asal permintaan tidak diizinkan.");
  }
  return null;
}

function localDevAlias(request: Request, appOrigin: string) {
  if (process.env.NODE_ENV !== "development") return null;
  const local = new URL(appOrigin);
  if (local.protocol !== "http:") return null;

  if (local.hostname === "127.0.0.1") local.hostname = "localhost";
  else if (local.hostname === "localhost") local.hostname = "127.0.0.1";
  else return null;

  return request.headers.get("host") === local.host ? local.origin : null;
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<{ data: T } | { response: NextResponse }> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return { response: apiError(422, "invalid_input", "Gunakan format JSON.") };
  }

  if (!request.body) return { response: apiError(422, "invalid_input", "Permintaan tidak valid.") };

  let body: unknown;
  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let payload = "";
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) {
        await reader.cancel();
        return { response: apiError(413, "payload_too_large", "Permintaan terlalu besar.") };
      }
      payload += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(payload + decoder.decode());
  } catch {
    return { response: apiError(422, "invalid_input", "Permintaan tidak valid.") };
  }

  const parsed = schema.safeParse(body);
  if (parsed.success) return { data: parsed.data };
  const fields: Record<string, string[]> = Object.create(null);
  for (const issue of parsed.error.issues) {
    const key = String(issue.path.at(-1) ?? "_");
    (fields[key] ??= []).push(issue.message);
  }
  return { response: apiError(422, "invalid_input", "Periksa kembali isian Anda.", fields) };
}
