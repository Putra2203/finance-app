"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { noticesChanged } from "./browser";

export function OpenNotification({id,destination}:{id:string;destination:string}) {
  const router=useRouter();
  useEffect(()=>{
    let active=true;
    const timeout=AbortSignal.timeout(2400);
    void fetch(`/api/notifications/${id}`,{
      method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"read"}),signal:timeout,
    }).catch(()=>undefined).then(()=>{
      if(active){noticesChanged();router.replace(destination);}
    });
    return ()=>{active=false;};
  },[destination,id,router]);
  return <p role="status" className="form-note">Membuka notifikasi… <Link href={destination}>Lanjutkan</Link></p>;
}
