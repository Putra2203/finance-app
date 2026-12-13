type StandaloneNavigator=Navigator&{standalone?:boolean;setAppBadge?:(count?:number)=>Promise<void>;clearAppBadge?:()=>Promise<void>};
export const browser=()=>navigator as StandaloneNavigator;
export const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||browser().standalone===true;
export const iOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
export function pushCapable() {
  return window.isSecureContext&&"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window&&
    "ServiceWorkerRegistration" in window&&"showNotification" in ServiceWorkerRegistration.prototype&&(!iOS()||standalone());
}
export async function applyBadge(unread:number) {
  try {
    if(unread===0)await browser().clearAppBadge?.();
    else await browser().setAppBadge?.(unread);
  } catch { /* Permission and API support vary. */ }
}
export async function readyWorker() {
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {
    return await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(new Error("worker_timeout")),6000);
    })]);
  } finally {if(timer)clearTimeout(timer);}
}
