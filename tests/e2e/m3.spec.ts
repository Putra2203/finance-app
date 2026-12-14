import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { localSupabase } from "../fixtures/supabase";

test("M3 owner reviews safely, sees provenance and can start reauthorization", async ({ page, baseURL }, testInfo) => {
  const { provision, sql } = localSupabase();
  const owner = await provision("Pemilik Uji");
  const origin = { origin: baseURL! };
  try {
    const denied = await page.request.get("/api/gmail/status");
    expect(denied.status()).toBe(401);
    expect((await page.request.post("/api/internal/gmail/sync", { headers: { authorization: "Bearer invalid" } })).status()).toBe(401);
    expect(
      (
        await page.request.post("/api/internal/gmail/sync", {
          headers: { authorization: "Bearer playwright-fixture-only-sync-secret-value" },
        })
      ).status(),
    ).toBe(200);

    await page.goto("/login");
    await page.getByLabel("Account email").fill(owner.email);
    await page.getByLabel("Password").fill(owner.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL("/onboarding");
    await page.goto("/activity");
    await page.getByRole("link", { name: "Gmail Sync" }).click();
    await expect(page.getByRole("button", { name: "Connect Gmail", exact: true })).toBeEnabled();
    await expect(page.getByText(/Review queue is clear/)).toBeVisible();
    const crossOrigin = await page.request.post("/api/gmail/connect", { headers: { origin: "https://example.invalid" } });
    expect(crossOrigin.status()).toBe(403);

    const opening = await page.request.post("/api/wallets", {
      headers: { ...origin, "idempotency-key": randomUUID() },
      data: {
        name: "Gmail test wallet",
        type: "BANK",
        opening: { amountIdr: "90000", observedAt: new Date(Date.now() - 86400000).toISOString() },
      },
    });
    expect(opening.status()).toBe(201);
    const walletId = (await opening.json()).data.id as string;
    const reviewId = randomUUID();
    sql(`insert into private.gmail_connections (user_id, state, subject, email)
      values ('${owner.id}','expired','fixture-mailbox','fixture@example.invalid');
      insert into public.transaction_sources (id,user_id,kind,mailbox_subject,message_id,provider,parser_version,status,reason,details)
      values ('${reviewId}','${owner.id}','GMAIL','fixture-mailbox','fixture-message','BCA','synthetic-e2e','review',
      'unsupported_format',jsonb_build_object('receivedAt',now(),'walletId','${walletId}'))`);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Gmail access expired" })).toBeVisible();
    for (const width of [360, 390, 1440]) {
      await page.setViewportSize({ width, height: 870 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.screenshot({ path: testInfo.outputPath(`gmail-${width}.png`) });
    }
    await page.getByRole("button", { name: "Review ticket" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Review and confirm" }).click();
    await dialog.getByText("Expense", { exact: true }).click();
    await dialog.getByLabel("Amount", { exact: true }).fill("25000");
    await dialog.getByLabel("Merchant or description").fill("Gmail test transaction");
    await dialog.getByLabel("Date and time").fill(
      sql(`select to_char(greatest(
      (now()-interval '1 second') at time zone 'Asia/Jakarta',
      date_trunc('day',now() at time zone 'Asia/Jakarta')),'YYYY-MM-DD"T"HH24:MI:SS')`),
    );
    await dialog.getByRole("button", { name: "Confirm and post" }).click();
    await expect(page.getByText(/Review queue is clear/)).toBeVisible();
    const status = await page.request.get("/api/gmail/status");
    expect(status.headers()["cache-control"]).toContain("no-store");
    expect((await status.json()).data.counts.imported).toBe(1);
    await page.getByRole("link", { name: "Transactions", exact: true }).click();
    await expect(page.getByRole("button", { name: /Gmail test transaction.*Gmail.*BCA/ })).toBeVisible();

    await page.getByRole("link", { name: "Gmail Sync" }).click();
    let authorization = "";
    await page.route("https://accounts.google.com/o/oauth2/v2/auth?**", (route) => {
      authorization = route.request().url();
      return route.fulfill({ status: 200, body: "Synthetic Google consent screen" });
    });
    await page.getByRole("button", { name: "Reconnect Gmail", exact: true }).click();
    await expect.poll(() => authorization).toContain("code_challenge_method=S256");
    const state = new URL(authorization).searchParams.get("state")!;
    const callback = new URL("/api/gmail/callback", baseURL);
    callback.search = new URLSearchParams({ state, error: "access_denied" }).toString();
    await page.goto(callback.toString());
    await expect(page.getByRole("main").getByRole("alert").filter({ hasText: "Gmail consent was cancelled." })).toBeVisible();
    await page.goto(callback.toString());
    await expect(page.getByRole("main").getByRole("alert").filter({ hasText: "Authorization session expired." })).toBeVisible();
  } finally {
    await owner.remove();
  }
});
