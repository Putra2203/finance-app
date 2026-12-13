import { expect,test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { localSupabase } from "../fixtures/supabase";

test("M4 owner creates an emergency goal and reserves real wallet funds",async ({page,baseURL},testInfo)=>{
  const {provision}=localSupabase();
  const owner=await provision("Pemilik Uji");
  try {
    await page.goto("/login");
    await page.getByLabel("Email akun").fill(owner.email);
    await page.getByLabel("Kata sandi").fill(owner.password);
    await page.getByRole("button",{name:"Masuk",exact:true}).click();
    await expect(page).toHaveURL("/onboarding");
    const wallet=await page.request.post("/api/wallets",{
      headers:{origin:baseURL!,"idempotency-key":randomUUID()},
      data:{name:"Kas uji tujuan",type:"BANK",opening:{amountIdr:"2000000",observedAt:new Date(Date.now()-86400000).toISOString()}},
    });
    expect(wallet.status()).toBe(201);
    const id=(await wallet.json()).data.id;
    await page.goto("/wealth");
    await page.getByRole("button",{name:"Siapkan dana darurat"}).click();
    const dialog=page.getByRole("dialog");
    await dialog.getByLabel("Target (Rp)",{exact:true}).fill("1000000");
    await dialog.getByRole("button",{name:"Simpan tujuan"}).click();
    await expect(page.getByRole("link",{name:/Dana darurat.*Dana yang dialokasikan/}).first()).toBeVisible();
    await page.getByRole("link",{name:/Dana darurat.*Dana yang dialokasikan/}).first().click();
    await expect(page.getByRole("heading",{name:"Rincian tujuan",level:1,exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Alokasikan dana"}).click();
    await dialog.getByLabel("Dompet",{exact:true}).selectOption(id);
    await dialog.getByLabel("Nominal (Rp)",{exact:true}).fill("500000");
    await dialog.getByRole("button",{name:"Alokasikan dana"}).click();
    await expect(page.getByText("50,00% · Rp500.000 / Rp1.000.000")).toBeVisible();
    await expect(page.getByRole("heading",{name:"Riwayat kontribusi"})).toBeVisible();
    for(const width of [360,390,1440]){
      await page.setViewportSize({width,height:900});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:testInfo.outputPath(`goal-${width}.png`)});
    }
    const dashboard=await page.request.get("/api/dashboard");
    const summary=(await dashboard.json()).data;
    expect(summary.totals.netWorthIdr).toBe("2000000");
    expect(summary.totals.protectedIdr).toBe("500000");
    expect(summary.totals.spendableIdr).toBe("1500000");
    await page.goto(`/activity/wallets/${id}`);
    await expect(page.getByText("Dana tujuan Rp500.000")).toBeVisible();
    const dedicated = await page.request.post("/api/wallets", {
      headers:{origin:baseURL!,"idempotency-key":randomUUID()},
      data:{name:"Cadangan uji tujuan",type:"SAVINGS",protected:true,
        opening:{amountIdr:"0",observedAt:new Date(Date.now()-86400000).toISOString()}},
    });
    expect(dedicated.status()).toBe(201);
    const dedicatedId=(await dedicated.json()).data.id;
    await page.goto("/wealth?tab=goals");
    await page.getByRole("button",{name:"Buat tujuan",exact:true}).click();
    await dialog.getByLabel("Nama tujuan",{exact:true}).fill("Tujuan transfer uji");
    await dialog.getByLabel("Target (Rp)",{exact:true}).fill("500000");
    await dialog.getByLabel("Dompet terlindungi khusus untuk transfer (opsional)",{exact:true}).selectOption(dedicatedId);
    await dialog.getByRole("button",{name:"Simpan tujuan"}).click();
    await page.getByRole("link",{name:/Tujuan transfer uji.*Dana yang dialokasikan/}).click();
    await page.getByRole("button",{name:"Transfer kontribusi",exact:true}).click();
    await dialog.getByLabel("Dompet",{exact:true}).selectOption(id);
    await dialog.getByLabel("Nominal (Rp)",{exact:true}).fill("200000");
    await dialog.getByRole("button",{name:"Transfer kontribusi",exact:true}).click();
    await expect(page.getByText("40,00% · Rp200.000 / Rp500.000")).toBeVisible();
    await page.goto("/activity");
    await expect(page.getByRole("button",{name:/Kontribusi tujuan/})).toBeVisible();
    await page.goto("/wealth?tab=projection");
    await expect(page.getByRole("heading",{name:"Proyeksi akhir tahun"})).toBeVisible();
    await page.getByRole("button",{name:"Ubah asumsi proyeksi"}).click();
    await dialog.getByLabel("Pendapatan bulanan (Rp)",{exact:true}).fill("6500000");
    await dialog.getByRole("button",{name:"Simpan asumsi"}).click();
    await expect(page.getByText("Asumsi proyeksi tersimpan.")).toBeVisible();
  } finally { await owner.remove(); }
});
