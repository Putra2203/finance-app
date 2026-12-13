import { expect, test, type Page } from "@playwright/test";
import { localSupabase } from "../fixtures/supabase";
import { randomUUID } from "node:crypto";

async function signIn(page: Page, owner: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email akun").fill(owner.email);
  await page.getByLabel("Kata sandi").fill(owner.password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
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
    await page.getByRole("button", { name: "Atur saldo awal" }).click();
    let sheet = page.getByRole("dialog");
    await sheet.getByLabel("BCA", { exact: true }).check();
    await sheet.getByLabel("ShopeePay", { exact: true }).check();
    await sheet.getByLabel("Saldo BCA").fill("6000000");
    await sheet.getByLabel("Saldo ShopeePay").fill("0");
    await sheet.getByLabel("Waktu pengamatan BCA").fill(localTime(48));
    await sheet.getByLabel("Waktu pengamatan ShopeePay").fill(localTime(48));
    await sheet.getByRole("button", { name: "Konfirmasi saldo awal" }).click();
    await expect(page.getByRole("link", { name: /BCA.*6\.000\.000/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /ShopeePay.*Rp0/ })).toBeVisible();

    await page.getByRole("button", { name: "Tambah dompet" }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByLabel("Nama dompet").fill("Dompet tambahan");
    await sheet.getByLabel("Jenis dompet").selectOption("CASH");
    await sheet.getByRole("button", { name: "Buat dompet" }).click();
    await expect(page.getByRole("link", { name: /Dompet tambahan/ })).toBeVisible();

    const createCategory = await page.request.post("/api/categories", {
      headers: { origin: baseURL!, "idempotency-key": randomUUID() },
      data: { name: "Makanan", kind: "EXPENSE" },
    });
    expect(createCategory.status()).toBe(201);

    await page.getByRole("button", { name: "Transfer", exact: true }).click();
    sheet = page.getByRole("dialog");
    await page.screenshot({ path: testInfo.outputPath("sheet-mobile.png") });
    await sheet.getByLabel("Nominal", { exact: true }).fill("200000");
    await sheet.getByLabel("Dompet asal").selectOption({ label: "BCA" });
    await sheet.getByLabel("Dompet tujuan").selectOption({ label: "ShopeePay" });
    await sheet.getByLabel("Biaya transfer", { exact: true }).fill("1000");
    await sheet.getByLabel("Nama transaksi").fill("Isi saldo uji");
    await sheet.getByLabel("Tanggal dan waktu").fill(localTime(24));
    await sheet.getByRole("button", { name: "Simpan transaksi" }).click();
    await expect(page.getByRole("link", { name: /BCA.*5\.799\.000/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /ShopeePay.*200\.000/ })).toBeVisible();

    await page.getByRole("link", { name: "Transaksi", exact: true }).click();
    await page.getByRole("button", { name: /Isi saldo uji/ }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByRole("button", { name: "Edit transaksi" }).click();
    await sheet.getByLabel("Nominal", { exact: true }).fill("175000");
    await sheet.getByLabel("Biaya transfer tercatat").selectOption("retain");
    await sheet.getByRole("button", { name: "Simpan koreksi" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Koreksi transaksi tersimpan." })).toBeVisible();

    await page.getByRole("button", { name: "Tambah transaksi", exact: true }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByLabel("Nominal", { exact: true }).fill("25000");
    await sheet.getByLabel("Dompet", { exact: true }).selectOption({ label: "ShopeePay" });
    await sheet.getByText("Makanan", { exact: true }).click();
    await sheet.getByLabel("Nama transaksi").fill("Warung uji");
    await sheet.getByLabel("Tanggal dan waktu").fill(localTime(12));
    await sheet.getByRole("button", { name: "Simpan transaksi" }).click();
    await expect(page.getByRole("button", { name: /Warung uji/ })).toBeVisible();

    await page.getByRole("button", { name: "Filter transaksi" }).click();
    await page.getByLabel("Kategori", { exact: true }).selectOption({ label: "Makanan" });
    await page.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(page.getByRole("button", { name: /Warung uji/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Isi saldo uji/ })).toHaveCount(0);
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.screenshot({ path: testInfo.outputPath("activity-desktop.png") });

    await page.getByRole("link", { name: "Dompet", exact: true }).click();
    await page.getByRole("link", { name: /ShopeePay.*150\.000/ }).click();
    await page.getByRole("button", { name: "Rekonsiliasi" }).click();
    sheet = page.getByRole("dialog");
    await sheet.getByLabel("Saldo aktual").fill("149000");
    await sheet.getByLabel("Waktu pengamatan").fill(localTime(1));
    await sheet.getByRole("button", { name: "Bandingkan saldo" }).click();
    await expect(sheet.getByText("−Rp1.000", { exact: true })).toBeVisible();
    await sheet.getByRole("button", { name: "Konfirmasi penyesuaian" }).click();
    await expect(page.getByText("Rp149.000", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Riwayat rekonsiliasi" })).toBeVisible();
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
    const body = { name: "Tunai uji", type: "CASH" };
    const headers = { origin: baseURL!, "idempotency-key": "wallet-e2e-create" };
    expect((await page.request.post("/api/wallets", { headers: { origin: "https://invalid.example" }, data: body })).status()).toBe(403);
    expect((await page.request.post("/api/wallets", { headers: { origin: baseURL! }, data: body })).status()).toBe(422);
    const created = await page.request.post("/api/wallets", { headers, data: body });
    expect(created.status()).toBe(201);
    expect(await (await page.request.post("/api/wallets", { headers, data: body })).json()).toEqual(await created.json());
    expect((await page.request.post("/api/wallets", { headers, data: { ...body, name: "Lainnya" } })).status()).toBe(409);
    expect((await page.request.get(`/api/wallets/${randomUUID()}`)).status()).toBe(404);
  } finally {
    await owner.remove();
  }
});
