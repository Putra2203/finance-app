import { expect,test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { localSupabase } from "../fixtures/supabase";

test("M5 notification history stays usable after denial, and the installed shell protects offline routes",async ({page,context,baseURL},testInfo)=>{
  const {provision,sql}=localSupabase();
  const owner=await provision("Pemilik Uji");
  const id=randomUUID();
  const destination=randomUUID();
  try {
    sql(`insert into private.notifications(id,user_id,kind,event_key,subject_id) values
      ('${id}','${owner.id}','TRANSACTION_IMPORTED','fixture:imported','${destination}')`);
    await page.addInitScript(()=>{
      if("Notification" in window){
        Object.defineProperty(Notification,"permission",{configurable:true,get:()=>"denied"});
        Object.defineProperty(Notification,"requestPermission",{configurable:true,value:()=>{
          sessionStorage.setItem("permission-requested","true");
          return Promise.resolve("denied");
        }});
      }
    });
    await page.goto("/login");
    await page.getByLabel("Email akun").fill(owner.email);
    await page.getByLabel("Kata sandi").fill(owner.password);
    await page.getByRole("button",{name:"Masuk",exact:true}).click();
    await expect(page).toHaveURL("/onboarding");
    await page.goto("/home");
    const bell=page.locator('header a[href="/notifications"]');
    await expect(bell).toContainText("1");
    await bell.click();
    await expect(page.getByRole("link",{name:/Transaksi baru telah diimpor/})).toBeVisible();
    const unread=page.getByRole("button",{name:/^Belum dibaca/});
    await expect(unread).toHaveText("Belum dibaca · 1");
    await page.getByRole("button",{name:"Tandai dibaca",exact:true}).click();
    await expect(page.getByRole("button",{name:"Tandai belum dibaca",exact:true})).toBeVisible();
    await expect(unread).toHaveText("Belum dibaca · 0");
    await page.getByRole("button",{name:"Tandai belum dibaca",exact:true}).click();
    await expect(unread).toHaveText("Belum dibaca · 1");
    await page.getByRole("link",{name:"Preferensi notifikasi"}).click();
    await expect(page.getByText(/Izin ditolak. Ubah izin/)).toBeVisible();
    await expect(page.getByRole("button",{name:"Aktifkan push di perangkat ini"})).toBeDisabled();
    expect(await page.evaluate(()=>sessionStorage.getItem("permission-requested"))).toBeNull();
    await expect(page.getByLabel("Tampilkan nominal di pratinjau")).not.toBeChecked();
    await page.getByLabel("Mulai jam tenang").fill("22:00");
    await page.getByLabel("Akhir jam tenang").fill("07:00");
    await page.getByRole("button",{name:"Simpan preferensi notifikasi"}).click();
    await expect(page.getByText("Preferensi tersimpan.")).toBeVisible();
    for(const width of [360,390,1440]){
      await page.setViewportSize({width,height:900});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:testInfo.outputPath(`notifications-${width}.png`)});
    }
    await page.reload();
    await expect(page.getByLabel("Mulai jam tenang")).toHaveValue("22:00");
    await expect(page.getByLabel("Akhir jam tenang")).toHaveValue("07:00");
    await page.goto(`/notifications/open/${id}`);
    await expect(page).toHaveURL(`/activity/transactions/${destination}`);
    await expect(page.getByRole("heading",{name:"Transaksi tidak tersedia"})).toBeVisible();

    await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBeTruthy();
    const publicPaths=await page.evaluate(async()=>{
      const cacheNames=(await caches.keys()).filter(name=>name.startsWith("compound-public-"));
      const entries=await Promise.all(cacheNames.map(async name=>await (await caches.open(name)).keys()));
      return entries.flat().map(entry=>new URL(entry.url).pathname).sort();
    });
    expect(publicPaths).toEqual(["/icons/compound-192.png","/offline.css","/offline.html"]);
    const statement=await page.request.get("/api/notifications");
    expect(statement.headers()["cache-control"]).toContain("no-store");
    await context.setOffline(true);
    await expect(page.getByText("Compound sedang offline")).toBeVisible();
    await page.goto("/notifications");
    await expect(page.getByRole("heading",{name:"Compound sedang offline"})).toBeVisible();
    await expect(page.getByText("Transaksi baru telah diimpor.")).toHaveCount(0);

    await context.setOffline(false);
    await page.getByRole("link",{name:"Coba lagi"}).click();
    await expect(page).toHaveURL("/home");
    const headers={origin:baseURL!,"idempotency-key":randomUUID()};
    const wallet=await page.request.post("/api/wallets",{headers,data:{name:"Kas uji tautan",type:"CASH"}});
    expect(wallet.status()).toBe(201);
    const transaction=await page.request.post("/api/transactions",{
      headers:{...headers,"idempotency-key":randomUUID()},data:{transaction:{type:"INCOME",amountIdr:"25000",
        walletId:(await wallet.json()).data.id,description:"Transaksi uji tautan",effectiveAt:new Date(Date.now()-500).toISOString()}},
    });
    expect(transaction.status()).toBe(201);
    const transactionId=(await transaction.json()).data.id;
    const linkedNotice=randomUUID();
    sql(`insert into private.notifications(id,user_id,kind,event_key,subject_id) values
      ('${linkedNotice}','${owner.id}','TRANSACTION_IMPORTED','fixture:linked','${transactionId}')`);
    await page.goto(`/notifications/open/${linkedNotice}`);
    await expect(page.getByRole("heading",{name:"Transaksi uji tautan"})).toBeVisible();
    await page.goto("/settings");
    await expect(page.getByRole("heading",{name:"Pasang Compound"})).toBeVisible();
    await page.getByRole("button",{name:/Keluar/}).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto(`/notifications/open/${id}`);
    await expect(page).toHaveURL(/\/login/);
  } finally {
    await context.setOffline(false);
    await owner.remove();
  }
});

test("M5 mock device enrollment requires a tap and logout removes the server binding",async ({page})=>{
  const {provision,sql}=localSupabase();
  const owner=await provision("Pemilik Uji");
  const endpoint="https://fcm.googleapis.com/fcm/send/fixture-"+randomUUID();
  try {
    await page.addInitScript(url=>{
      let permission: NotificationPermission = sessionStorage.getItem("fixture-push-granted") ? "granted" : "default";
      const makeKey=(bytes:number[])=>btoa(String.fromCharCode(...bytes)).replace(/=+$/,"");
      const sub={
        options:{applicationServerKey:null},
        toJSON:()=>({endpoint:url,keys:{p256dh:makeKey([4,...Array(64).fill(0)]),auth:makeKey(Array(16).fill(0))}}),
        unsubscribe:async()=>{sessionStorage.removeItem("fixture-push-granted");return true;},
      };
      Object.defineProperty(Notification,"permission",{configurable:true,get:()=>permission});
      Object.defineProperty(Notification,"requestPermission",{configurable:true,value:()=>{
        permission="granted";
        sessionStorage.setItem("fixture-push-granted","true");
        return Promise.resolve(permission);
      }});
      PushManager.prototype.getSubscription=async()=>sessionStorage.getItem("fixture-push-granted") ? sub as unknown as PushSubscription : null;
      PushManager.prototype.subscribe=async()=>sub as unknown as PushSubscription;
      Object.defineProperty(navigator,"clearAppBadge",{configurable:true,value:async()=>{sessionStorage.setItem("fixture-badge-cleared","true");}});
    },endpoint);
    await page.goto("/login");
    await page.getByLabel("Email akun").fill(owner.email);
    await page.getByLabel("Kata sandi").fill(owner.password);
    await page.getByRole("button",{name:"Masuk",exact:true}).click();
    await expect(page).toHaveURL("/onboarding");
    await page.goto("/notifications?view=settings");
    const enable=page.getByRole("button",{name:"Aktifkan push di perangkat ini"});
    await expect(enable).toBeEnabled();
    expect(await page.evaluate(()=>sessionStorage.getItem("fixture-push-granted"))).toBeNull();
    await enable.click();
    await expect(page.getByText("Perangkat terdaftar untuk push.")).toBeVisible();
    await expect(page.getByText("Perangkat ini",{exact:true})).toBeVisible();
    expect(sql(`select count(*) from private.push_subscriptions where user_id='${owner.id}'`)).toBe("1");
    const crossOrigin=await page.request.patch("/api/notifications/preferences",{
      headers:{origin:"https://example.invalid"},data:{},
    });
    expect(crossOrigin.status()).toBe(403);
    expect((await page.request.post("/api/internal/notifications/dispatch")).status()).toBe(401);
    const publicDeviceData=await page.request.get("/api/push/subscriptions");
    expect(await publicDeviceData.text()).not.toContain(endpoint);
    await page.goto("/settings");
    await page.getByRole("button",{name:/Keluar/}).click();
    await expect(page).toHaveURL(/\/login/);
    expect(sql(`select count(*) from private.push_subscriptions where user_id='${owner.id}'`)).toBe("0");
    expect(await page.evaluate(()=>sessionStorage.getItem("fixture-badge-cleared"))).toBe("true");
    expect((await page.request.get("/api/push/subscriptions")).status()).toBe(401);
  } finally { await owner.remove(); }
});
