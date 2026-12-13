/* Compound public offline assets. Increase this version when the shell changes. */
const prefix = "compound-public-";
const cacheName = prefix + "m5-v1";
const offline = "/offline.html";
const publicFiles = new Map([
  [offline, "text/html"], ["/offline.css", "text/css"], ["/icons/compound-192.png", "image/png"],
]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const responses = await Promise.all([...publicFiles].map(async ([path,type]) => {
      const response = await fetch(path,{cache:"reload",credentials:"omit",redirect:"error"});
      if (!response.ok || !response.headers.get("content-type")?.startsWith(type)) throw new Error("Offline shell unavailable");
      return [path,response];
    }));
    const cache = await caches.open(cacheName);
    await Promise.all(responses.map(([path,response]) => cache.put(path,response)));
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if (event.data?.type==="ACTIVATE_UPDATE") event.waitUntil(self.skipWaiting());
});
async function staticFallback(path) {
  const cache=await caches.open(cacheName);
  return cache.match(path);
}
self.addEventListener("fetch", event => {
  const request=event.request;
  const url=new URL(request.url);
  if (url.origin!==self.location.origin || request.method!=="GET") return;
  if (request.mode==="navigate") {
    event.respondWith(fetch(request,{cache:"no-store"}).catch(async ()=>
      await staticFallback(offline) || new Response("Compound sedang offline.",{status:503,headers:{"Content-Type":"text/plain;charset=utf-8"}})));
    return;
  }
  if (publicFiles.has(url.pathname) && !url.search) {
    event.respondWith(fetch(request,{cache:"no-store"}).catch(async ()=>
      await staticFallback(url.pathname) || new Response(null,{status:503})));
    return;
  }
  if (url.pathname.startsWith("/api/") || url.searchParams.has("_rsc") || request.headers.has("RSC")) {
    event.respondWith(fetch(request,{cache:"no-store"}));
  }
});

async function broadcast(type) {
  const clients=await self.clients.matchAll({type:"window"});
  for(const client of clients)client.postMessage({type});
}
self.addEventListener("push",event=>{
  event.waitUntil((async()=>{
    let id;
    try {const value=event.data?.json()?.id;if(typeof value==="string"&&uuid.test(value))id=value;} catch {}
    let body="Ada aktivitas baru di Compound.";
    let count;
    if(id){
      try{
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),1800);
        try {
          const response=await fetch("/api/notifications/preview?id="+id,{cache:"no-store",credentials:"same-origin",redirect:"error",signal:controller.signal});
          if(response.ok){
            const {data}=await response.json();
            if(typeof data?.text==="string"&&data.text.length<=240)body=data.text;
            if(Number.isSafeInteger(data?.unread)&&data.unread>=0)count=data.unread;
          }
        } finally { clearTimeout(timer); }
      } catch {}
    }
    // Always present a visible notification, including when authenticated preview is unavailable.
    await self.registration.showNotification("Compound",{
      body,tag:id?`compound-${id}`:"compound-activity",icon:"/icons/compound-192.png",data:{id},
    });
    if(count!==undefined && self.navigator.setAppBadge)await self.navigator.setAppBadge(count).catch(()=>undefined);
    await broadcast("NOTIFICATIONS_CHANGED");
  })());
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const id=event.notification.data?.id;
  const route=typeof id==="string"&&uuid.test(id)?"/notifications/open/"+id:"/notifications";
  const destination=new URL(route,self.location.origin).href;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const existing=windows.find(client=>new URL(client.url).origin===self.location.origin);
    if(existing){
      if(existing.url===destination){await existing.focus();return;}
      const navigated=await existing.navigate(destination).catch(()=>null);
      if(navigated){await navigated.focus();return;}
    }
    await self.clients.openWindow(destination);
  })());
});
self.addEventListener("pushsubscriptionchange", event=>{
  event.waitUntil((async()=>{
    const current=event.newSubscription;
    if(current){
      const value=current.toJSON();
      if(value.endpoint && value.keys?.p256dh && value.keys?.auth) {
        try {
          await fetch("/api/push/subscriptions",{
            method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",
            body:JSON.stringify({action:"reconcile",subscription:{endpoint:value.endpoint,p256dh:value.keys.p256dh,auth:value.keys.auth}}),
          });
        } catch {}
      }
    }
    await broadcast("SUBSCRIPTION_CHANGED");
  })());
});
