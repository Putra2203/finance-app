import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import type { LookupFunction } from "node:net";
import webPush from "web-push";
import { summarize, type Snapshot } from "@/modules/budget/summary";
import { approvedEndpoint, pushInput, retryDelay, type PushInput } from "./policy";
import type { Worker } from "./data";
import type { vapidEnv } from "./env";

const privateRanges = new BlockList();
for (const [range,prefix] of [["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],["169.254.0.0",16],
  ["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],
  ["198.51.100.0",24],["203.0.113.0",24],["224.0.0.0",4],["240.0.0.0",4]] as const) privateRanges.addSubnet(range,prefix);
for (const [range,prefix] of [["2001::",23],["2001:db8::",32],["2002::",16],["3fff::",20]] as const) privateRanges.addSubnet(range,prefix,"ipv6");
const globalV6=new BlockList();
globalV6.addSubnet("2000::",3,"ipv6");

export function publicAddress(address:string) {
  const family=isIP(address);
  return family===4 ? !privateRanges.check(address,"ipv4")
    : family===6 && globalV6.check(address,"ipv6") && !privateRanges.check(address,"ipv6");
}

export async function sendPush(input:PushInput,id:string,vapid:NonNullable<ReturnType<typeof vapidEnv>>,signal:AbortSignal) {
  const endpoint=approvedEndpoint(input.endpoint);
  const parsed=pushInput.safeParse(input);
  if(!endpoint||!parsed.success)return {status:400};
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {
    const addresses=await Promise.race([
      lookup(endpoint.hostname,{all:true}),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("dns_timeout")),2500);}),
    ]);
    if (!addresses.length || addresses.some(({address})=>!publicAddress(address))) return {status:400};
    signal.throwIfAborted();
    const pinned=addresses[0];
    const pin:LookupFunction=(_hostname,_options,callback)=>callback(null,pinned.address,pinned.family);
    const details=webPush.generateRequestDetails({
      endpoint:endpoint.href, keys:{p256dh:input.p256dh,auth:input.auth},
    },JSON.stringify({id}),{vapidDetails:vapid,TTL:900,contentEncoding:"aes128gcm"});
    return await new Promise<{status:number;after?:string}>((resolve,reject)=>{
      const outgoing=request(endpoint,{
        method:"POST",headers:details.headers,signal:AbortSignal.any([signal,AbortSignal.timeout(4500)]),
        lookup:pin,family:pinned.family,servername:endpoint.hostname,agent:false,
      },response=>{
        resolve({status:response.statusCode??0,after:response.headers["retry-after"]});
        response.destroy();
      });
      outgoing.on("error",reject);
      outgoing.end(details.body);
    });
  } finally { if(timer)clearTimeout(timer); }
}

type Claim={id:string;lease:string};
type Delivery=PushInput & { notificationId:string; attempts:number;kind:string };
export async function scanBudget(worker:Worker,ownerId?:string) {
  const claim=await worker<{ownerId:string;claim:string;snapshot:Snapshot}|null>("scan",{ownerId});
  if(!claim)return 0;
  const signals=summarize(claim.snapshot).budget?.notificationSignals??[];
  if(signals.length)await worker("record_budget",{ownerId:claim.ownerId,claim:claim.claim,signals});
  return signals.length;
}

export async function dispatch(worker:Worker,transport:(sub:PushInput,id:string,signal:AbortSignal)=>Promise<{status:number;after?:string}>) {
  const stopwatch=AbortSignal.timeout(20_000);
  const list=await worker<Claim[]>("claim");
  async function delivery(claim:Claim) {
    if(stopwatch.aborted)return "deferred";
    const item=await worker<Delivery|null>("prepare",claim);
    if(!item)return "deferred";
    const {endpoint,p256dh,auth,notificationId,attempts}=item;
    const response=await transport({endpoint,p256dh,auth},notificationId,stopwatch).catch(()=>({status:0,after:undefined}));
    const status=response.status;
    const outcome=status>=200&&status<300?"accepted":status===404||status===410?"expired":
      status===429||status>=500||!status?"retry":"rejected";
    await worker("finish",{...claim,outcome,retrySeconds:retryDelay(attempts,response.after)});
    return outcome;
  }
  const outcomes=[];
  for(let index=0;index<list.length;index+=3)outcomes.push(...await Promise.allSettled(list.slice(index,index+3).map(delivery)));
  return {claimed:list.length,accepted:outcomes.filter(x=>x.status==="fulfilled"&&x.value==="accepted").length,
    failed:outcomes.filter(x=>x.status==="rejected"||x.value==="retry"||x.value==="expired"||x.value==="rejected").length};
}
