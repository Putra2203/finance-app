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
  await page.getByLabel("Account email").fill(owner.email);
  await page.getByLabel("Password").fill(owner.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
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
  await page.getByLabel("Account email").fill(owner.email);
  await page.getByLabel("Password").fill("WrongLocalTestPassword");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  await login(page);
  await expect(page).toHaveURL("/onboarding");
  const authCookies = (await context.cookies()).filter(({ name }) => name.includes("auth-token"));
  expect(authCookies.length).toBeGreaterThan(0);
  expect(authCookies.every(({ httpOnly, sameSite }) => httpOnly && sameSite === "Lax")).toBe(true);

  await page.getByRole("button", { name: "Get started" }).click();
  await expect(page.getByRole("heading", { name: "Your income" })).toBeVisible();
  await page.getByLabel("Monthly base salary").fill("9007199254740993");
  await page.getByLabel("Payday day of month").selectOption("31");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Living budget" })).toBeVisible();
  await page.getByRole("link", { name: "Continue later" }).click();
  await expect(page).toHaveURL("/home");
  await page.reload();
  await page.getByRole("link", { name: "Continue setup" }).click();
  await expect(page.getByRole("heading", { name: "Living budget" })).toBeVisible();
  const { data } = await (await page.request.get("/api/me")).json();
  expect(data.settings.salaryIdr).toBe("9007199254740993");
  expect(data.settings.payday).toBe(31);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Opening funds" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Financial goals" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Review your setup" })).toBeVisible();
  await page.getByRole("button", { name: "Open Home" }).click();
  await expect(page).toHaveURL("/home");

  await page.goto("/profile");
  await page.getByLabel("Full name").fill("Compound Owner");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Profile saved.");

  await page.goto("/settings");
  await page.getByText("Dark", { exact: true }).click();
  await page.locator("section", { has: page.getByRole("heading", { name: "Regional & display", exact: true }) }).getByRole("button", { name: "Save" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("status")).toContainText("Settings saved.");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL("/login");
  expect((await page.request.get("/api/me")).status()).toBe(401);
  expect((await context.cookies()).filter(({ name }) => name.includes("auth-token"))).toEqual([]);
  expect(localSupabase().sql("select action from public.audit_logs where action like 'auth.%' order by id")).toBe("auth.login\nauth.logout");
  expect(pageErrors).toEqual([]);
});

test("responsive Direction B shell, clasp dock and install metadata", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/home");
  const nav = page.getByRole("navigation", { name: "Primary navigation" });

  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("home-mobile.png") });
  for (const [label, href] of [["Activity", "/activity"], ["Plan", "/plan"], ["Wealth", "/wealth"], ["Assistant", "/assistant"]]) {
    await nav.getByRole("button", { name: /open all sections/ }).click();
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(href);
  }
  await page.goto("/notifications");
  await expect(page.getByText("All caught up").first()).toBeVisible();

  await page.goto("/home");
  for (const width of [800, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await expect(nav).toHaveCSS("width", "112px");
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
