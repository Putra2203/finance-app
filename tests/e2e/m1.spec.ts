import { expect, test, type Page } from "@playwright/test";
import { localSupabase } from "../fixtures/supabase";
import { randomUUID } from "node:crypto";

async function signIn(page: Page, owner: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Account email").fill(owner.email);
  await page.getByLabel("Password").fill(owner.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/onboarding");
}

function localTime(hoursAgo: number) {
  return new Date(Date.now() + (7 - hoursAgo) * 3_600_000).toISOString().slice(0, 19);
}

test("M1 Activity uses live wallets, fee transfers, corrections and reconciliation", async ({ page, baseURL }, testInfo) => {
  const { provision } = localSupabase();
  const owner = await provision("Pemilik Uji");
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, owner);
    await page.goto("/activity?tab=wallets");
    await page.getByRole("button", { name: "Set opening balances" }).click();
    let sheet = page.getByRole("dialog");
    await sheet.getByLabel("BCA", { exact: true }).check();
    await sheet.getByLabel("ShopeePay", { exact: true }).check();
    await sheet.getByLabel("BCA balance").fill("6000000");
    await sheet.getByLabel("ShopeePay balance").fill("0");
    await sheet.getByLabel("BCA observed at").fill(localTime(48));
    await sheet.getByLabel("ShopeePay observed at").fill(localTime(48));
    await sheet.getByRole("button", { name: "Confirm opening balances" }).click();
    await expect(page.getByRole("link", { name: /BCA.*6\.000\.000/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /ShopeePay.*Rp0/ })).toBeVisible();

    await page.getByRole("button", { name: "Add wallet" }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByLabel("Wallet name").fill("Extra cash");
    await sheet.getByLabel("Wallet type").selectOption("CASH");
    await sheet.getByRole("button", { name: "Create wallet" }).click();
    await expect(page.getByRole("link", { name: /Extra cash/ })).toBeVisible();

    const createCategory = await page.request.post("/api/categories", {
      headers: { origin: baseURL!, "idempotency-key": randomUUID() },
      data: { name: "Food", kind: "EXPENSE" },
    });
    expect(createCategory.status()).toBe(201);

    await page.getByRole("button", { name: "Transfer", exact: true }).click();
    sheet = page.getByRole("dialog");
    await page.screenshot({ path: testInfo.outputPath("sheet-mobile.png") });
    await sheet.getByLabel("Amount", { exact: true }).fill("200000");
    await sheet.getByRole("group", { name: "Choose wallet" }).getByRole("button", { name: /BCA/ }).click();
    await sheet.getByRole("group", { name: "Choose destination wallet" }).getByRole("button", { name: /ShopeePay/ }).click();
    await sheet.getByLabel("Transfer fee (optional)", { exact: true }).fill("1000");
    await sheet.getByLabel("Merchant or description").fill("Test top-up");
    await sheet.getByLabel("Date and time").fill(localTime(24));
    await sheet.getByRole("button", { name: "Save entry" }).click();
    await expect(page.getByRole("link", { name: /BCA.*5\.799\.000/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /ShopeePay.*200\.000/ })).toBeVisible();

    await page.getByRole("link", { name: "Transactions", exact: true }).click();
    await page.getByRole("button", { name: /Test top-up/ }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByRole("button", { name: "Edit entry" }).click();
    await sheet.getByLabel("Amount", { exact: true }).fill("175000");
    await sheet.getByLabel("Linked transfer fee").selectOption("retain");
    await sheet.getByRole("button", { name: "Save correction" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Transaction correction saved." })).toBeVisible();

    await page.getByRole("button", { name: "Add entry", exact: true }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByLabel("Amount", { exact: true }).fill("25000");
    await sheet.getByRole("group", { name: "Choose wallet" }).getByRole("button", { name: /ShopeePay/ }).click();
    await sheet.getByText("Food", { exact: true }).click();
    await sheet.getByLabel("Merchant or description").fill("Test cafe");
    await sheet.getByLabel("Date and time").fill(localTime(12));
    await sheet.getByRole("button", { name: "Save entry" }).click();
    await expect(page.getByRole("button", { name: /Test cafe/ })).toBeVisible();

    await page.getByRole("button", { name: "More filters" }).click();
    await page.getByLabel("Category", { exact: true }).selectOption({ label: "Food" });
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page.getByRole("button", { name: /Test cafe/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Test top-up/ })).toHaveCount(0);
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.screenshot({ path: testInfo.outputPath("activity-desktop.png") });

    await page.getByRole("link", { name: "Wallets", exact: true }).click();
    await page.getByRole("link", { name: /ShopeePay.*150\.000/ }).click();
    await page.getByRole("button", { name: "Reconcile" }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByLabel("Counted balance").fill("149000");
    await sheet.getByLabel("Observed at").fill(localTime(1));
    await sheet.getByRole("button", { name: "Compare balance" }).click();
    await expect(sheet.getByText("−Rp1.000", { exact: true })).toBeVisible();
    await sheet.getByRole("button", { name: "Post adjustment" }).click();
    await expect(page.getByText("Rp149.000", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reconciliation history" })).toBeVisible();
  } finally {
    await owner.remove();
  }
});

test("financial API requires an active owner and same-origin idempotent commands", async ({ page, request, baseURL }) => {
  expect((await request.get("/api/wallets")).status()).toBe(401);
  expect((await request.get(`/api/transactions/${randomUUID()}`)).status()).toBe(401);
  const owner = await localSupabase().provision("Pemilik Uji");
  try {
    await signIn(page, owner);
    const body = { name: "Test cash", type: "CASH" };
    const headers = { origin: baseURL!, "idempotency-key": "wallet-e2e-create" };
    expect((await page.request.post("/api/wallets", { headers: { origin: "https://invalid.example" }, data: body })).status()).toBe(403);
    expect((await page.request.post("/api/wallets", { headers: { origin: baseURL! }, data: body })).status()).toBe(422);
    const created = await page.request.post("/api/wallets", { headers, data: body });
    expect(created.status()).toBe(201);
    expect(await (await page.request.post("/api/wallets", { headers, data: body })).json()).toEqual(await created.json());
    expect((await page.request.post("/api/wallets", { headers, data: { ...body, name: "Other" } })).status()).toBe(409);
    expect((await page.request.get(`/api/wallets/${randomUUID()}`)).status()).toBe(404);
  } finally {
    await owner.remove();
  }
});
