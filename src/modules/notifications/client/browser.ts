import { applyBadge,pushCapable,readyWorker } from "@/modules/pwa/browser";
import type { Device } from "../contracts";

const route="/api/push/subscriptions";
export const noticesChanged=()=>window.dispatchEvent(new Event("compound-notices-changed"));

export async function readDevices() {
  const response=await fetch(route,{cache:"no-store"});
  if(!response.ok)throw new Error("Daftar perangkat belum tersedia.");
  return (await response.json() as {data:{devices:Device[];publicKey:string|null}}).data;
}

export async function saveSubscription(value:PushSubscription,action:"subscribe"|"reconcile") {
  const {endpoint,keys}=value.toJSON();
  if(!endpoint||!keys?.p256dh||!keys?.auth)throw new Error("Kunci perangkat tidak tersedia.");
  const response=await fetch(route,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,subscription:{endpoint,p256dh:keys.p256dh,auth:keys.auth}})});
  if(!response.ok)throw new Error("Pendaftaran perangkat gagal. Coba lagi.");
}

export function applicationKey(value:string) {
  return Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"=")),v=>v.charCodeAt(0));
}
export async function removeDevice(id:string,current=false) {
  if(!(await fetch(`${route}/${id}`,{method:"DELETE"})).ok)throw new Error("Perangkat belum dapat dihapus.");
  if(current)await clearDevice();
}
export async function clearDevice() {
  await applyBadge(0);
  if(!("serviceWorker" in navigator))return;
  try {
    const registration=await navigator.serviceWorker.getRegistration("/");
    const subscription=await registration?.pushManager?.getSubscription();
    await subscription?.unsubscribe();
  } catch {}
}
export async function reconcileDevice() {
  if(!("serviceWorker" in navigator))return;
  const registration=await navigator.serviceWorker.getRegistration("/");
  if(!registration?.pushManager)return;
  const sub=await registration.pushManager.getSubscription();
  const {devices}=await readDevices();
  const current=devices.find(device=>device.current&&device.active);
  if(!current)return;
  if(!sub||!("Notification" in window)||Notification.permission!=="granted"){
    await removeDevice(current.id,true);
  } else if(pushCapable()) await saveSubscription(sub,"reconcile");
}
export async function enrollDevice(publicKey:string) {
  // This invocation begins directly inside the user's click handler.
  const permission=Notification.permission==="default"?await Notification.requestPermission():Notification.permission;
  if(permission!=="granted")return permission;
  const registration=await readyWorker();
  const applicationServerKey=applicationKey(publicKey);
  let subscription=await registration.pushManager.getSubscription();
  if(subscription?.options.applicationServerKey){
    const current=new Uint8Array(subscription.options.applicationServerKey);
    if(current.length!==applicationServerKey.length||current.some((value,i)=>value!==applicationServerKey[i])){
      await subscription.unsubscribe();
      subscription=null;
    }
  }
  subscription??=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
  await saveSubscription(subscription,"subscribe");
  return permission;
}
