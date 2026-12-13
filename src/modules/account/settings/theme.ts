import { cookies } from "next/headers";
import { readEnv } from "@/lib/env";
import { themes } from "./schema";

export async function readTheme() {
  const value = (await cookies()).get("compound-theme")?.value;
  return themes.find((theme) => theme === value) ?? "system";
}

export async function persistTheme(theme: (typeof themes)[number]) {
  (await cookies()).set("compound-theme", theme, {
    path: "/",
    sameSite: "lax",
    secure: readEnv()?.secureCookies ?? false,
    httpOnly: true,
    maxAge: 31_536_000,
  });
}
