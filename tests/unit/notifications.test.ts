import { describe, expect,it,vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { approvedEndpoint,notificationDestination,retryDelay } from "@/modules/notifications/server/policy";
import { publicAddress,dispatch } from "@/modules/notifications/server/dispatch";
import type { Worker } from "@/modules/notifications/server/data";
import { noticeText } from "@/modules/notifications/contracts";

describe("notification boundaries",()=>{
  it("allows known push services and rejects unsafe endpoints and nonpublic addresses",()=>{
    for(const url of ["https://abc.push.apple.com/a","https://fcm.googleapis.com/fcm/send/x","https://updates.push.services.mozilla.com/wpush/v2/x"])
      expect(approvedEndpoint(url)).not.toBeNull();
    for(const url of ["http://fcm.googleapis.com/x","https://push.apple.com.evil.test/x","https://evilpush.apple.com/x",
      "https://127.0.0.1/x","https://fcm.googleapis.com@127.0.0.1/x","https://name@fcm.googleapis.com/x","https://abc.push.apple.com:8080/x",
      "https://abc.push.apple.com/x#fragment","https://169.254.169.254/x"])
      expect(approvedEndpoint(url)).toBeNull();
    for(const ip of ["127.0.0.1","192.168.1.2","100.64.2.3","169.254.169.254","::1","::ffff:8.8.8.8","fc00::1","2001:db8::3"])
      expect(publicAddress(ip)).toBe(false);
    expect(publicAddress("142.250.74.46")).toBe(true);
    expect(publicAddress("2607:f8b0:400a:805::200e")).toBe(true);
  });
  it("builds safe private routes and generic (including salary) preview defaults",()=>{
    const id="368fdebf-ead9-4d55-b17f-9ee517398b8e";
    expect(notificationDestination("TRANSACTION_IMPORTED",id)).toBe("/activity/transactions/"+id);
    expect(notificationDestination("TRANSACTION_IMPORTED","//example.test")).toBe("/activity");
    expect(notificationDestination("TRANSACTION_REVIEW_REQUIRED","javascript:alert(1)")).toBe("/activity?tab=sync#review");
    const data={id,kind:"TRANSACTION_IMPORTED" as const,category:"transaction" as const,variant:"salary" as const,createdAt:"",readAt:null};
    expect(noticeText(data)).toBe("Transaksi baru telah diimpor.");
    expect(noticeText(data,true)).toBe("Pemasukan gaji telah diimpor.");
  });
  it("backs off and marks temporary, permanent and successful transport outcomes",async()=>{
    expect(retryDelay(3)).toBe(240);
    expect(retryDelay(1,"600")).toBe(600);
    expect(retryDelay(2,"99999")).toBe(3600);
    const finished:unknown[]=[];
    const worker:Worker=async <T>(op:string,payload:object={})=>{
      const id=(payload as {id:string}).id;
      if(op==="claim")return [1,2,3,4].map(i=>({id:String(i),lease:String(i)})) as T;
      if(op==="prepare")return {endpoint:id,notificationId:id,p256dh:"",auth:"",attempts:2} as T;
      finished.push(payload);
      return {} as T;
    };
    const report=await dispatch(worker, async ({endpoint})=>({status:[0,201,410,429,502][Number(endpoint)],after:"120"}));
    expect(report).toEqual({claimed:4,accepted:1,failed:3});
    expect(finished).toEqual(expect.arrayContaining([
      expect.objectContaining({id:"2",outcome:"expired"}),expect.objectContaining({id:"3",outcome:"retry",retrySeconds:120}),
      expect.objectContaining({id:"1",outcome:"accepted"}),expect.objectContaining({id:"4",outcome:"retry"}),
    ]));
  });
});

type WorkerEvent={ waitUntil:(promise:Promise<unknown>)=>void; respondWith:(response:Promise<Response>)=>void; [key:string]:unknown };
function simulateWorker(fetchResponse:typeof fetch=vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"))) {
  const listeners=new Map<string,(event:WorkerEvent)=>void>();
  const storage=new Map<string,Response>();
  const focus=vi.fn(async()=>undefined), navigate=vi.fn(async()=>({focus}));
  const skipWaiting=vi.fn(async()=>undefined), showNotification=vi.fn(async()=>undefined);
  const drop=vi.fn(async()=>true);
  const cache={
    put:vi.fn(async (path:string,response:Response)=>{storage.set(path,response);}),
    match:vi.fn(async (path:string)=>storage.get(path)?.clone()),
  };
  runInNewContext(readFileSync("public/sw.js","utf8"),{
    self:{
      addEventListener:(name:string,handle:(event:WorkerEvent)=>void)=>listeners.set(name,handle),
      location:{origin:"https://compound.test"},skipWaiting,navigator:{},
      clients:{claim:vi.fn(),matchAll:async()=>[{url:"https://compound.test/home",navigate,focus,postMessage:vi.fn()}]},
      registration:{showNotification},
    },
    caches:{open:async()=>cache,keys:async()=>["compound-public-old","another-app"],delete:drop},
    fetch:fetchResponse,URL,Response,AbortController,setTimeout,clearTimeout,
  });
  async function emit(event:string,details:object={}) {
    let promise:Promise<unknown>|undefined;
    listeners.get(event)?.({
      waitUntil:p=>{promise=p;},respondWith:p=>{promise=p;},...details,
    });
    return promise;
  }
  return {emit,storage,cache,navigate,focus,skipWaiting,showNotification,drop};
}
describe("service worker isolation",()=>{
  it("preloads only static approved files and retains unrelated cache versions",async()=>{
    const app=simulateWorker(async input=>new Response("public",{
      headers:{"content-type":String(input).endsWith(".html")?"text/html":String(input).endsWith(".css")?"text/css":"image/png"},
    }));
    await app.emit("install");await app.emit("activate");
    expect([...app.storage.keys()]).toEqual(["/offline.html","/offline.css","/icons/compound-192.png"]);
    expect(app.drop).toHaveBeenCalledExactlyOnceWith("compound-public-old");
    expect(app.skipWaiting).not.toHaveBeenCalled();
    await app.emit("message",{data:{type:"ACTIVATE_UPDATE"}});
    expect(app.skipWaiting).toHaveBeenCalledTimes(1);
  });
  it("falls back to generic HTML but keeps API and RSC network-only and leaves mutations unhandled",async()=>{
    const app=simulateWorker();
    app.storage.set("/offline.html",new Response("generic offline"));
    const request=(path:string,mode="cors",method="GET")=>({url:"https://compound.test"+path,mode,method,headers:new Headers()});
    const offline=await app.emit("fetch",{request:request("/home","navigate")}) as Response;
    expect(await offline.text()).toBe("generic offline");
    await expect(app.emit("fetch",{request:request("/api/dashboard")})).rejects.toThrow("offline");
    await expect(app.emit("fetch",{request:request("/home?_rsc=test")})).rejects.toThrow("offline");
    expect(await app.emit("fetch",{request:request("/api/transactions","cors","POST")})).toBeUndefined();
    expect(app.cache.put).not.toHaveBeenCalled();
  });
  it("opens only a same-origin event route and shows generic text if preview is unavailable",async()=>{
    const app=simulateWorker();
    const id="368fdebf-ead9-4d55-b17f-9ee517398b8e";
    await app.emit("push",{data:{json:()=>({id,title:"Financial amount",url:"https://example.test"})}});
    expect(app.showNotification).toHaveBeenCalledWith("Compound",expect.objectContaining({body:"Ada aktivitas baru di Compound.",tag:"compound-"+id}));
    await app.emit("notificationclick",{notification:{close:vi.fn(),data:{id,url:"https://example.test"}}});
    expect(app.navigate).toHaveBeenLastCalledWith("https://compound.test/notifications/open/"+id);
    await app.emit("notificationclick",{notification:{close:vi.fn(),data:{id:"//example.test"}}});
    expect(app.navigate).toHaveBeenLastCalledWith("https://compound.test/notifications");
  });
});
