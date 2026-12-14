"use client";

import { createContext,useContext,useEffect,useState,type ReactNode } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { applyBadge } from "@/modules/pwa/browser";
import { reconcileDevice } from "./browser";
import { sessionEndEvent, sessionStorageKey } from "@/modules/account/auth/browser-session";

const noticeCount=createContext(0);

export function NotificationRuntime({children}:{children:ReactNode}) {
  const [count,setCount]=useState(0);
  useEffect(()=>{
    let active=true;
    let lastScan=0,lastDevice=0;
    let busy=false;
    async function update() {
      if(!active||busy||document.visibilityState!=="visible"||!navigator.onLine)return;
      busy=true;
      try{
        const scan=Date.now()-lastScan>=60_000;
        if(scan)lastScan=Date.now();
        let response=scan?await fetch("/api/notifications/sync",{method:"POST",cache:"no-store"}):null;
        if(!response?.ok)response=await fetch("/api/notifications?count=true",{cache:"no-store"});
        if(response.status===401||response.status===403){
          if(active)window.dispatchEvent(new Event(sessionEndEvent));
          return;
        }
        if(response.ok){
          const {data}=await response.json() as {data:{unread:number}};
          if(active){setCount(data.unread);await applyBadge(data.unread);}
        }
        if(Date.now()-lastDevice>=5*60_000){lastDevice=Date.now();void reconcileDevice().catch(()=>undefined);}
      } catch {} finally {busy=false;}
    }
    const worker=(event:MessageEvent)=>{
      if(event.data?.type==="NOTIFICATIONS_CHANGED")void update();
      if(event.data?.type==="SUBSCRIPTION_CHANGED")void reconcileDevice().catch(()=>undefined);
    };
    void update();
    const timer=setInterval(update,60_000);
    document.addEventListener("visibilitychange",update);window.addEventListener("online",update);
    window.addEventListener("compound-notices-changed",update);
    navigator.serviceWorker?.addEventListener("message",worker);
    return ()=>{
      active=false;clearInterval(timer);
      document.removeEventListener("visibilitychange",update);window.removeEventListener("online",update);
      window.removeEventListener("compound-notices-changed",update);navigator.serviceWorker?.removeEventListener("message",worker);
    };
  },[]);
  return <noticeCount.Provider value={count}>{children}</noticeCount.Provider>;
}

export function useUnreadCount() {
  return useContext(noticeCount);
}

export function NotificationBell() {
  const count=useContext(noticeCount);
  return <Link className="b-rnd notification-bell" href="/notifications" prefetch={false} aria-label={count?`Notifications, ${count} unread`:"Notifications"}>
    <Bell size={20} aria-hidden />{count>0&&<span className="notification-badge" aria-hidden>{count>99?"99+":count}</span>}</Link>;
}

export function ProtectedPageRecovery() {
  const queryClient=useQueryClient();
  useEffect(()=>{
    const conceal=()=>{document.documentElement.dataset.sessionSuspended="true";};
    const end=()=>{
      conceal();
      queryClient.clear();
      void applyBadge(0);
      window.location.replace("/login");
    };
    const onStorage=(event:StorageEvent)=>{if(event.key===sessionStorageKey&&event.newValue)end();};
    const restore=(event:PageTransitionEvent)=>{
      if(event.persisted)window.location.reload();
      else delete document.documentElement.dataset.sessionSuspended;
    };
    window.addEventListener("pagehide",conceal);window.addEventListener("pageshow",restore);
    window.addEventListener("storage",onStorage);window.addEventListener(sessionEndEvent,end);
    return ()=>{
      window.removeEventListener("pagehide",conceal);window.removeEventListener("pageshow",restore);
      window.removeEventListener("storage",onStorage);window.removeEventListener(sessionEndEvent,end);
    };
  },[queryClient]);
  return null;
}
