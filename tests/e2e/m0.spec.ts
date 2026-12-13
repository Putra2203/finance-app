import { expect, test, type Page } from "@playwright/test";
import { localSupabase } from "../fixtures/supabase";

let owner: Awaited<ReturnType<ReturnType<typeof localSupabase>["provision"]>>;

test.beforeEach(async () => {
  owner = await localSupabase().provision("Pemilik Uji");
});

test.afterEach(async () => {
  await owner?.remove();
});

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email akun").fill(owner.email);
  await page.getByLabel("Kata sandi").fill(owner.password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/(onboarding|home)$/);
}

test("unauthenticated pages and API are protected", async ({ page, request }) => {
  for (const path of ["/home", "/activity", "/plan", "/wealth", "/assistant", "/settings", "/notifications", "/profile", "/onboarding"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp("/login\\?next="));
  }
  const api = await request.get("/api/me");
  expect(api.status()).toBe(401);
  expect(api.headers()["cache-control"]).toContain("no-store");
  const csrf = await request.post("/api/auth/login", { headers: { origin: "https://invalid.example" }, data: {} });
  expect(csrf.status()).toBe(403);
  expect((await request.post("/api/auth/signup", { data: {} })).status()).toBe(404);
});

test("owner signs in, saves and resumes onboarding, edits profile/settings, then signs out", async ({ page, context }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/login");
  await page.getByLabel("Email akun").fill(owner.email);
  await page.getByLabel("Kata sandi").fill("WrongLocalTestPassword");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Email atau kata sandi salah." })).toBeVisible();

  await login(page);
  await expect(page).toHaveURL("/onboarding");
  const authCookies = (await context.cookies()).filter(({ name }) => name.includes("auth-token"));
  expect(authCookies.length).toBeGreaterThan(0);
  expect(authCookies.every(({ httpOnly, sameSite }) => httpOnly && sameSite === "Lax")).toBe(true);

  await page.getByRole("button", { name: "Mulai" }).click();
  await expect(page.getByRole("heading", { name: "Pendapatan Anda" })).toBeVisible();
  await page.getByLabel("Gaji pokok per bulan").fill("9007199254740993");
  await page.getByLabel("Tanggal gajian").selectOption("31");
  await page.getByRole("button", { name: "Lanjutkan" }).click();
  await expect(page.getByRole("heading", { name: "Anggaran hidup" })).toBeVisible();
  await page.getByRole("link", { name: "Lanjutkan nanti" }).click();
  await expect(page).toHaveURL("/home");
  await page.reload();
  await page.getByRole("link", { name: "Lanjutkan penyiapan" }).click();
  await expect(page.getByRole("heading", { name: "Anggaran hidup" })).toBeVisible();
  const { data } = await (await page.request.get("/api/me")).json();
  expect(data.settings.salaryIdr).toBe("9007199254740993");
  expect(data.settings.payday).toBe(31);
  await page.getByRole("button", { name: "Lanjutkan" }).click();
  await expect(page.getByRole("heading", { name: "Dana awal" })).toBeVisible();
  await page.getByRole("button", { name: "Lanjutkan" }).click();
  await expect(page.getByRole("heading", { name: "Tujuan keuangan" })).toBeVisible();
  await page.getByRole("button", { name: "Lanjutkan" }).click();
  await expect(page.getByRole("heading", { name: "Tinjau draf Anda" })).toBeVisible();
  await page.getByRole("button", { name: "Buka Beranda" }).click();
  await expect(page.getByRole("heading", { name: "Pengaturan awal tersimpan" })).toBeVisible();

  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Profil" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("link", { name: "Edit profil" }).click();
  await page.getByLabel("Nama lengkap").fill("Pemilik Compound");
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByRole("status")).toContainText("Profil tersimpan.");

  await page.goto("/settings");
  await page.getByText("Gelap", { exact: true }).click();
  await page.locator("section", { has: page.getByRole("heading", { name: "Preferensi", exact: true }) }).getByRole("button", { name: "Simpan" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("status")).toContainText("Pengaturan tersimpan.");
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL("/login");
  expect((await page.request.get("/api/me")).status()).toBe(401);
  expect((await context.cookies()).filter(({ name }) => name.includes("auth-token"))).toEqual([]);
  expect(localSupabase().sql("select action from public.audit_logs where action like 'auth.%' order by id")).toBe("auth.login\nauth.logout");
  expect(pageErrors).toEqual([]);
});

test("responsive shell, placeholders and install metadata", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/home");
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });

  for (const width of [360, 390, 959]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(nav).toHaveCSS("flex-direction", "row");
    await expect(nav).toHaveCSS("bottom", "0px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("home-mobile.png") });
  for (const [label, href] of [["Aktivitas", "/activity"], ["Rencana", "/plan"], ["Kekayaan", "/wealth"], ["Asisten", "/assistant"]]) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(href);
    await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
  }
  await page.getByRole("link", { name: "Notifikasi", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Belum ada notifikasi" })).toBeVisible();

  await page.goto("/home");
  await page.setViewportSize({ width: 960, height: 844 });
  await expect(nav).toHaveCSS("flex-direction", "column");
  await page.setViewportSize({ width: 1440, height: 980 });
  await expect(nav).toHaveCSS("flex-direction", "column");
  await expect(nav).toHaveCSS("width", "232px");
  await expect(page.locator(".columns")).toHaveCSS("grid-template-columns", /^\d+(\.\d+)?px \d+(\.\d+)?px$/);
  await page.screenshot({ path: testInfo.outputPath("home-desktop.png") });

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/home");
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
});

test("a disabled owner is denied on pages and API with an existing session", async ({ page, context }) => {
  await login(page);
  expect((await page.request.get("/api/me")).status()).toBe(200);
  const { sql } = localSupabase();
  sql(`update public.profiles set state = 'disabled' where user_id = '${owner.id}'`);
  expect((await context.cookies()).some(({ name }) => name.includes("auth-token"))).toBe(true);
  expect((await page.request.get("/api/me")).status()).toBe(403);
  await page.goto("/settings");
  await expect(page).toHaveURL("/login?access=denied");
});
