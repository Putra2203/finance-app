import { describe, expect, it } from "vitest";
import { settingsPatchSchema, onboardingSchema, idr } from "@/modules/account/settings/schema";
import { formatIdr } from "@/modules/account/settings/format";
import { accountDestination } from "@/modules/account/auth/redirect";
import { readEnv } from "@/lib/env";

describe("M0 settings", () => {
  it("preserves IDR beyond the safe integer boundary", () => {
    const amount = "9007199254740993";
    expect(settingsPatchSchema.parse({ salaryIdr: amount }).salaryIdr).toBe(amount);
    expect(formatIdr(amount)).toBe("Rp9.007.199.254.740.993");
    expect(idr.parse("9223372036854775807")).toBe("9223372036854775807");
  });

  it("rejects numbers, overflow and non-canonical monetary strings", () => {
    for (const amount of [200, "9223372036854775808", "01", "-5", "1.1", "5e3", "abc", ""]) {
      expect(idr.safeParse(amount).success).toBe(false);
    }
  });

  it("validates ranges and combinations", () => {
    expect(settingsPatchSchema.safeParse({ payday: 31, timezone: "Asia/Jakarta", bonusFrequency: 12 }).success).toBe(true);
    expect(settingsPatchSchema.safeParse({ payday: null }).success).toBe(true);
    for (const values of [
      { payday: 32 }, { bonusFrequency: -1 }, { timezone: "Incorrect/Zone" },
      { livingBudgetIdr: "20", transportBudgetIdr: "21" },
      { salaryIdr: "9223372036854775807", maximumBonusIdr: "1" },
      { state: "active" },
    ]) expect(settingsPatchSchema.safeParse(values).success).toBe(false);
    expect(onboardingSchema.safeParse({ changes: {}, nextStep: 6 }).success).toBe(false);
  });
});

describe("M0 environment and navigation boundaries", () => {
  const source = {
    APP_ORIGIN: "https://compound.example",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  };
  it("accepts configured origins and publishable keys, including legacy anon JWTs", () => {
    expect(readEnv(source)?.secureCookies).toBe(true);
    const anon = Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url");
    expect(readEnv({ ...source, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: `header.${anon}.signature` })).not.toBeNull();
    expect(readEnv({ ...source, APP_ORIGIN: "http://127.0.0.1:3000" })?.secureCookies).toBe(false);
  });
  it("rejects secret keys, non-HTTPS remote hosts and origins with paths", () => {
    const service = Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url");
    for (const value of ["sb_secret_test", `header.${service}.signature`, ""]) {
      expect(readEnv({ ...source, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: value })).toBeNull();
    }
    expect(readEnv({ ...source, APP_ORIGIN: "http://compound.example" })).toBeNull();
    expect(readEnv({ ...source, APP_ORIGIN: "https://compound.example/app" })).toBeNull();
  });
  it("redirects only to known app routes", () => {
    expect(accountDestination("/activity")).toBe("/activity");
    for (const path of ["//other.example", "/\\other.example", "https://other.example", "/api/me", "/login", "/home?url=bad"]) {
      expect(accountDestination(path)).toBe("/home");
    }
  });
});
