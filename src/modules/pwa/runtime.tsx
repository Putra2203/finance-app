"use client";

import { useEffect,useState } from "react";
import { Button,Card } from "@/components/ui/primitives";
import { iOS,standalone } from "./browser";
import Link from "next/link";

type InstallPrompt=Event&{prompt():Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};
const dismissed="compound-install-dismissed";

export function PwaRuntime() {
  const [waiting,setWaiting]=useState<ServiceWorker>();
  const [activated,setActivated]=useState(false);
  const [prompt,setPrompt]=useState<InstallPrompt>();
  const [offer,setOffer]=useState(false);
  const [offline,setOffline]=useState(false);
  useEffect(()=>{
    const online=()=>setOffline(!navigator.onLine);
    const offerInstall=()=> {
      let until=0;
      try {until=Number(localStorage.getItem(dismissed)??0);} catch {}
      if(!standalone()&&Date.now()>until)setOffer(true);
    };
    const install=(event:Event)=>{event.preventDefault();setPrompt(event as InstallPrompt);offerInstall();};
    const installed=()=>{setOffer(false);setPrompt(undefined);};
    const requestPrompt=()=>window.dispatchEvent(new Event("compound-native-install-ready"));
    window.addEventListener("beforeinstallprompt",install);
    window.addEventListener("appinstalled",installed);
    window.addEventListener("compound-check-install",requestPrompt);
    window.addEventListener("online",online);window.addEventListener("offline",online);online();
    let registration:ServiceWorkerRegistration|undefined;
    let pending:ServiceWorker|null=null;
    let disposed=false;
    const change=()=>{if(pending?.state==="activated"){setWaiting(undefined);setActivated(true);}};
    const observe=()=>{
      const worker=registration?.installing;
      if(worker)worker.addEventListener("statechange",()=>{
        if(!disposed&&worker.state==="installed"&&navigator.serviceWorker.controller){pending=worker;setWaiting(worker);}
      });
    };
    if(window.isSecureContext&&"serviceWorker" in navigator){
      void navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).then(result=>{
        if(disposed)return;
        registration=result;
        if(result.waiting&&navigator.serviceWorker.controller){pending=result.waiting;setWaiting(result.waiting);}
        result.addEventListener("updatefound",observe);
      }).catch(()=>undefined);
      navigator.serviceWorker.addEventListener("controllerchange",change);
    }
    return ()=>{
      disposed=true;
      registration?.removeEventListener("updatefound",observe);
      if("serviceWorker" in navigator)navigator.serviceWorker.removeEventListener("controllerchange",change);
      window.removeEventListener("beforeinstallprompt",install);window.removeEventListener("appinstalled",installed);
      window.removeEventListener("compound-check-install",requestPrompt);
      window.removeEventListener("online",online);window.removeEventListener("offline",online);
    };
  },[]);
  useEffect(()=>{
    function sync() {
      if(prompt)window.dispatchEvent(new Event("compound-install-available"));
    }
    async function open(){
      if(!prompt||standalone())return;
      try {await prompt.prompt();await prompt.userChoice;} catch {}
      setPrompt(undefined);setOffer(false);
    }
    const ready=()=>sync();
    window.addEventListener("compound-native-install-ready",ready);
    window.addEventListener("compound-native-install",open);
    sync();
    return ()=>{window.removeEventListener("compound-native-install-ready",ready);window.removeEventListener("compound-native-install",open);};
  },[prompt]);
  function hide() {
    try {localStorage.setItem(dismissed,String(Date.now()+14*86_400_000));} catch {}
    setOffer(false);
  }
  return <>
    {offline&&<div className="pwa-offline" role="status"><Card className="form-stack">
      <h2>Compound sedang offline</h2><p>Sambungkan internet untuk membuka data dan mencatat transaksi.</p>
      <Button onClick={()=>window.location.reload()}>Coba lagi</Button></Card></div>}
    {(waiting||activated||offer)&&!offline&&<aside className="pwa-banner" aria-label="Status aplikasi">
      {waiting&&<><p>Pembaruan Compound tersedia.</p><Button variant="secondary" onClick={()=>waiting.postMessage({type:"ACTIVATE_UPDATE"})}>Siapkan pembaruan</Button></>}
      {activated&&<><p>Pembaruan siap. Simpan pekerjaan sebelum memuat ulang.</p><Button onClick={()=>window.location.reload()}>Muat ulang</Button></>}
      {offer&&prompt&&!waiting&&!activated&&<><p>Pasang Compound di perangkat ini.</p><Button onClick={()=>window.dispatchEvent(new Event("compound-native-install"))}>Pasang</Button>
        <Button variant="outline" onClick={hide}>Nanti</Button></>}
    </aside>}
  </>;
}

export function InstallHelp({card=true}:{card?:boolean}) {
  const [status,setStatus]=useState({installed:false,ios:false,native:false});
  useEffect(()=>{
    const media=window.matchMedia("(display-mode: standalone)");
    const update=()=>setStatus(prev=>({...prev,installed:standalone(),ios:iOS()}));
    const available=()=>setStatus(prev=>({...prev,native:true}));
    const used=()=>setStatus(prev=>({...prev,native:false}));
    update();media.addEventListener("change",update);
    window.addEventListener("compound-install-available",available);window.addEventListener("compound-native-install",used);
    window.dispatchEvent(new Event("compound-check-install"));
    return ()=>{media.removeEventListener("change",update);window.removeEventListener("compound-install-available",available);window.removeEventListener("compound-native-install",used);};
  },[]);
  const content=<><h2>Pasang Compound</h2>
    {status.installed?<p className="subtle">Compound dibuka sebagai aplikasi mandiri.</p>:status.ios?<details><summary>Petunjuk pemasangan Safari</summary><ol className="list-decimal pl-5">
      <li>Buka Compound di Safari dan ketuk <b>Bagikan</b>.</li>
      <li>Pilih <b>Tambahkan ke Layar Utama</b>. Jika ada opsi <b>Buka sebagai aplikasi web</b>, aktifkan.</li>
      <li>Buka Compound dari ikonnya di Layar Utama.</li>
    </ol></details>:<p className="subtle">Pilih opsi pasang aplikasi dari menu browser jika tersedia.</p>}
    {!status.installed&&status.native&&<Button onClick={()=>window.dispatchEvent(new Event("compound-native-install"))}>Pasang Compound</Button>}
    <Link href="/notifications?view=settings" className="button" data-variant="outline">Pengaturan notifikasi</Link>
  </>;
  return card?<Card className="form-stack">{content}</Card>:content;
}
