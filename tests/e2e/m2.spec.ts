import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { localSupabase } from "../fixtures/supabase";

test("owner creates a budget and sees a quick-action expense update Home", async ({ page, baseURL }, testInfo) => {
  const { provision, sql } = localSupabase();
  const owner = await provision("Pemilik Uji");
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Email akun").fill(owner.email);
    await page.getByLabel("Kata sandi").fill(owner.password);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await expect(page).toHaveURL("/onboarding");
    const opening = await page.request.post("/api/wallets", {
      headers: { origin: baseURL!, "idempotency-key": randomUUID() },
      data: { name: "BCA anggaran", type: "BANK", opening: {
        amountIdr: "2000000", observedAt: new Date(Date.now() - 86_400_000).toISOString(),
      } },
    });
    expect(opening.status()).toBe(201);
    await page.goto("/plan");
    await page.getByRole("button", { name: "Buat anggaran" }).click();
    await page.getByLabel("Batas anggaran").fill("2000000");
    await page.getByRole("button", { name: "Simpan anggaran" }).click();
    await expect(page.getByRole("heading", { name: "Sisa anggaran" })).toBeVisible();
    await page.goto("/home");
    await expect(page.getByRole("heading", { name: "Total kekayaan bersih" })).toBeVisible();
    await page.getByRole("link", { name: "Tambah transaksi" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Nominal", { exact: true }).fill("25000");
    await sheet.getByLabel("Dompet", { exact: true }).selectOption({ label: "BCA anggaran" });
    await sheet.getByLabel("Nama transaksi").fill("Belanja uji M2");
    const postingTime = sql(`select to_char(greatest(
      (statement_timestamp()-interval '2 seconds') at time zone 'Asia/Jakarta',
      date_trunc('day',statement_timestamp() at time zone 'Asia/Jakarta')
    ),'YYYY-MM-DD"T"HH24:MI:SS')`);
    await sheet.getByLabel("Tanggal dan waktu").fill(postingTime);
    await sheet.getByRole("button", { name: "Simpan transaksi" }).click();
    await expect(page.getByRole("button", { name: /Belanja uji M2/ })).toBeVisible();
    await page.getByRole("link", { name: "Beranda", exact: true }).click();
    await expect(page.getByText("Belanja uji M2")).toBeVisible();
    const summary = await page.request.get("/api/dashboard");
    expect(summary.headers()["cache-control"]).toContain("no-store");
    const { data } = await summary.json();
    expect(data.totals.expensesIdr).toBe("25000");
    expect(data.budget.remainingBudgetIdr).toBe("1975000");
    await expect(page.getByRole("heading", { name: "Pemasukan dan pengeluaran" })).toBeVisible();
    for (const width of [360, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`) });
    }
    await page.getByRole("link", { name: "Kelola anggaran" }).click();
    await expect(page.getByText("Terpakai Rp25.000 dari Rp2.000.000", { exact: false })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("plan-desktop.png") });
  } finally {
    await owner.remove();
  }
});
