import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { localSupabase } from "../fixtures/supabase";

test("owner creates a budget and sees a quick-action expense update Home", async ({ page, baseURL }, testInfo) => {
  const { provision, sql } = localSupabase();
  const owner = await provision("Pemilik Uji");
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Account email").fill(owner.email);
    await page.getByLabel("Password").fill(owner.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL("/onboarding");
    const opening = await page.request.post("/api/wallets", {
      headers: { origin: baseURL!, "idempotency-key": randomUUID() },
      data: {
        name: "BCA budget",
        type: "BANK",
        opening: {
          amountIdr: "2000000",
          observedAt: new Date(Date.now() - 86_400_000).toISOString(),
        },
      },
    });
    expect(opening.status()).toBe(201);
    await page.goto("/plan");
    await page.getByRole("button", { name: "Create budget" }).click();
    await page.getByLabel("Cycle budget limit").fill("2000000");
    await page.getByRole("button", { name: "Save budget" }).click();
    await expect(page.getByRole("heading", { name: "Monthly budget" })).toBeVisible();
    await page.goto("/home");
    await expect(page.getByText("Net worth", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Expense" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Amount", { exact: true }).fill("25000");
    await sheet.getByRole("group", { name: "Choose wallet" }).getByRole("button", { name: /BCA budget/ }).click();
    await sheet.getByLabel("Merchant or description").fill("M2 test expense");
    const postingTime = sql(`select to_char(greatest(
      (statement_timestamp()-interval '2 seconds') at time zone 'Asia/Jakarta',
      date_trunc('day',statement_timestamp() at time zone 'Asia/Jakarta')
    ),'YYYY-MM-DD"T"HH24:MI:SS')`);
    await sheet.getByLabel("Date and time").fill(postingTime);
    await sheet.getByRole("button", { name: "Save entry" }).click();
    await expect(page.getByRole("button", { name: /M2 test expense/ })).toBeVisible();
    await page.goto("/home");
    await expect(page.getByText("M2 test expense")).toBeVisible();
    const summary = await page.request.get("/api/dashboard");
    expect(summary.headers()["cache-control"]).toContain("no-store");
    const { data } = await summary.json();
    expect(data.totals.expensesIdr).toBe("25000");
    expect(data.budget.remainingBudgetIdr).toBe("1975000");
    for (const width of [360, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`) });
    }
    await page.goto("/plan");
    await expect(page.getByText("Rp25.000")).toBeVisible();
    await expect(page.getByText("Rp1.975.000")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("plan-desktop.png") });
  } finally {
    await owner.remove();
  }
});
