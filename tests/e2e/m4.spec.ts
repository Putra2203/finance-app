import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { localSupabase } from "../fixtures/supabase";

test("M4 owner creates an emergency goal and reserves real wallet funds", async ({ page, baseURL }, testInfo) => {
  const { provision } = localSupabase();
  const owner = await provision("Pemilik Uji");
  try {
    await page.goto("/login");
    await page.getByLabel("Account email").fill(owner.email);
    await page.getByLabel("Password").fill(owner.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL("/onboarding");
    const wallet = await page.request.post("/api/wallets", {
      headers: { origin: baseURL!, "idempotency-key": randomUUID() },
      data: {
        name: "Goal test cash",
        type: "BANK",
        opening: { amountIdr: "2000000", observedAt: new Date(Date.now() - 86400000).toISOString() },
      },
    });
    expect(wallet.status()).toBe(201);
    const id = (await wallet.json()).data.id;
    await page.goto("/wealth");
    await page.getByRole("button", { name: "Set up emergency fund" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Target amount (Rp)", { exact: true }).fill("1000000");
    await dialog.getByRole("button", { name: "Save goal" }).click();
    await expect(page.getByRole("link", { name: /Emergency fund.*Allocated funds/ }).first()).toBeVisible();
    await page.getByRole("link", { name: /Emergency fund.*Allocated funds/ }).first().click();
    await expect(page.getByRole("heading", { name: "Goal detail", level: 1, exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Allocate funds" }).click();
    await dialog.getByLabel("Wallet", { exact: true }).selectOption(id);
    await dialog.getByLabel("Amount (Rp)", { exact: true }).fill("500000");
    await dialog.getByRole("button", { name: "Allocate funds" }).click();
    await expect(page.getByText(/50\.0% · Rp500\.000 of Rp1\.000\.000/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Contribution history" })).toBeVisible();
    for (const width of [360, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: testInfo.outputPath(`goal-${width}.png`) });
    }
    const dashboard = await page.request.get("/api/dashboard");
    const summary = (await dashboard.json()).data;
    expect(summary.totals.netWorthIdr).toBe("2000000");
    expect(summary.totals.protectedIdr).toBe("500000");
    expect(summary.totals.spendableIdr).toBe("1500000");
    await page.goto(`/activity/wallets/${id}`);
    await expect(page.getByText(/Goal-allocated Rp500\.000/)).toBeVisible();
    const dedicated = await page.request.post("/api/wallets", {
      headers: { origin: baseURL!, "idempotency-key": randomUUID() },
      data: {
        name: "Dedicated goal reserve",
        type: "SAVINGS",
        protected: true,
        opening: { amountIdr: "0", observedAt: new Date(Date.now() - 86400000).toISOString() },
      },
    });
    expect(dedicated.status()).toBe(201);
    const dedicatedId = (await dedicated.json()).data.id;
    await page.goto("/wealth?tab=goals");
    await page.getByRole("button", { name: "Create goal", exact: true }).click();
    await dialog.getByLabel("Goal name", { exact: true }).fill("Transfer test goal");
    await dialog.getByLabel("Target amount (Rp)", { exact: true }).fill("500000");
    await dialog.getByLabel("Dedicated protected wallet for transfers (optional)", { exact: true }).selectOption(dedicatedId);
    await dialog.getByRole("button", { name: "Save goal" }).click();
    await page.getByRole("link", { name: /Transfer test goal.*Allocated funds/ }).click();
    await page.getByRole("button", { name: "Transfer contribution", exact: true }).click();
    await dialog.getByLabel("Wallet", { exact: true }).selectOption(id);
    await dialog.getByLabel("Amount (Rp)", { exact: true }).fill("200000");
    await dialog.getByRole("button", { name: "Transfer contribution", exact: true }).click();
    await expect(page.getByText(/40\.0% · Rp200\.000 of Rp500\.000/)).toBeVisible();
    await page.goto("/activity");
    await expect(page.getByRole("button", { name: /Kontribusi tujuan|Transfer/ })).toBeVisible();
    await page.goto("/wealth?tab=projection");
    await expect(page.getByRole("heading", { name: "Year-end projection" })).toBeVisible();
    await page.getByRole("button", { name: "Edit projection assumptions" }).click();
    await dialog.getByLabel("Monthly salary (Rp)", { exact: true }).fill("6500000");
    await dialog.getByRole("button", { name: "Save assumptions" }).click();
    await expect(page.getByText("Projection assumptions saved.")).toBeVisible();
  } finally {
    await owner.remove();
  }
});
