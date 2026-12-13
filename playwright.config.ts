import { defineConfig, devices } from "@playwright/test";
import { generateVAPIDKeys } from "web-push";
import { disposableSupabaseUrls } from "./tests/fixtures/supabase";

try {
  process.loadEnvFile(".env.test");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const baseURL = "http://127.0.0.1:3100";
disposableSupabaseUrls();
const testVapid = generateVAPIDKeys();

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: baseURL + "/login",
    env: {
      APP_ORIGIN: baseURL,
      // Local OAuth redirect and consent-denial tests use synthetic credentials and no Google calls.
      GMAIL_ENABLED: "true",
      GMAIL_SCHEDULE_ENABLED: "false",
      GOOGLE_OAUTH_CLIENT_ID: "playwright-fixture",
      GOOGLE_OAUTH_CLIENT_SECRET: "playwright-fixture-secret",
      GOOGLE_OAUTH_REDIRECT_URI: baseURL + "/api/gmail/callback",
      SUPABASE_SERVICE_ROLE_KEY: process.env.TEST_SUPABASE_SERVICE_KEY ?? "",
      GMAIL_TOKEN_KEY_VERSION: "1",
      GMAIL_TOKEN_ENCRYPTION_KEYS: JSON.stringify({ "1": Buffer.alloc(32, 1).toString("base64url") }),
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: testVapid.publicKey,
      VAPID_PRIVATE_KEY: testVapid.privateKey,
      VAPID_SUBJECT: "mailto:fixture@example.com",
      NOTIFICATION_DISPATCH_SECRET: "",
      GMAIL_SYNC_SECRET: "playwright-fixture-only-sync-secret-value",
    },
    reuseExistingServer: false,
  },
});
