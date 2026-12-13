"use client";

import Link from "next/link";
import { useEffect,useState,type FormEvent } from "react";
import { Bell, Check, ChevronRight, Smartphone } from "lucide-react";
import { Button,Card,EmptyState,Field } from "@/components/ui/primitives";
import { Feedback,fieldText } from "@/modules/ledger/activity/interaction";
import { iOS,pushCapable,standalone } from "@/modules/pwa/browser";
import { categories, noticeText,labels,settings,type Category,type Device,type Notice,type Preferences } from "../contracts";
import { enrollDevice,noticesChanged,readDevices,removeDevice } from "./browser";

type Page={items:Notice[];next:{before:string;beforeId:string}|null};
const date=(at:string,zone:string)=>new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:zone}).format(new Date(at));

export function NotificationCenter({timezone,initial}:{timezone:string;initial:Page}) {
  const [filter,setFilter]=useState<Category| "all">("all");
  const [unread,setUnread]=useState(false);
  const [page,setPage]=useState(initial);
  const [count,setCount]=useState<number>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string>();
  async function fetchPage(category:Category|"all",unseen:boolean,cursor?:Page["next"]) {
    setBusy(true);setError(undefined);
    try {
      const params=new URLSearchParams();
      if(category!=="all")params.set("category",category);
      if(unseen)params.set("unread","true");
      if(cursor){params.set("before",cursor.before);params.set("beforeId",cursor.beforeId);}
      const response=await fetch("/api/notifications?"+params,{cache:"no-store"});
      if(!response.ok)throw new Error();
      const {data}=await response.json() as {data:Page};
      setPage(current=>({items:cursor?[...current.items,...data.items]:data.items,next:data.next}));
    } catch {setError("Riwayat notifikasi belum dapat dimuat. Coba lagi.");}
    finally {setBusy(false);}
  }
  useEffect(()=>{
    let active=true;
    const load=()=>void fetch("/api/notifications?count=true",{cache:"no-store"}).then(async response=>{
      if(response.ok&&active){const {data}=await response.json();setCount(data.unread);}
    }).catch(()=>undefined);
    load();window.addEventListener("compound-notices-changed",load);
    return ()=>{active=false;window.removeEventListener("compound-notices-changed",load);};
  },[]);
  async function mark(action:"read"|"unread"|"archive"|"read_all",id?:string) {
    setBusy(true);setError(undefined);
    try{
      const response=await fetch(id?`/api/notifications/${id}`:"/api/notifications",{
        method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action}),
      });
      if(!response.ok)throw new Error();
      noticesChanged();await fetchPage(filter,unread);
    }catch{setError("Perubahan notifikasi belum tersimpan.");setBusy(false);}
  }
  return <div className="view">
    <div className="ledger-actions">
      <Link className="button" data-variant="outline" href="/notifications?view=settings">Preferensi notifikasi</Link>
      <Button variant="outline" disabled={busy||!count} onClick={()=>void mark("read_all")}><Check size={16} aria-hidden />Tandai semua dibaca</Button>
    </div>
    <nav className="segment notification-tabs" aria-label="Kategori notifikasi">
      {(["all",...categories] as const).map(key=><Button variant={filter===key?"primary":"outline"} key={key} disabled={busy}
        aria-pressed={filter===key} onClick={()=>{setFilter(key);void fetchPage(key,unread);}}>{key==="all"?"Semua":labels[key]}</Button>)}
    </nav>
    <div className="ledger-actions"><Button variant="outline" disabled={busy} aria-pressed={unread}
      onClick={()=>{setUnread(!unread);void fetchPage(filter,!unread);}}>Belum dibaca{count!==undefined?` · ${count}`:""}</Button>
      <Button variant="outline" disabled={busy} onClick={()=>void fetchPage(filter,unread)}>Muat ulang</Button></div>
    <Feedback text={error} error/>
    {busy&&<p role="status" className="subtle">Memuat notifikasi…</p>}
    {!page.items.length&&!busy?<EmptyState icon={Bell} title="Belum ada notifikasi" description="Pemberitahuan Compound akan tampil di sini."/>:
      <Card className="view">{page.items.map(item=><article key={item.id} className="notification-item">
        <Link href={`/notifications/open/${item.id}`} prefetch={false} className="row">
          <span className="icon-well"><Bell size={18} aria-hidden/></span>
          <span className="row-copy"><b>{noticeText(item,true)}</b>
            <small>{labels[item.category]} · {date(item.createdAt,timezone)}{item.readAt?"":" · Belum dibaca"}</small>
          </span><ChevronRight size={18} aria-hidden/>
        </Link>
        <div className="ledger-actions">
          <Button variant="outline" disabled={busy} onClick={()=>void mark(item.readAt?"unread":"read",item.id)}>
            {item.readAt?"Tandai belum dibaca":"Tandai dibaca"}</Button>
          <Button variant="outline" disabled={busy} onClick={()=>void mark("archive",item.id)}>Arsipkan</Button>
        </div>
      </article>)}</Card>}
    {page.next&&<Button variant="outline" disabled={busy} onClick={()=>void fetchPage(filter,unread,page.next)}>Muat notifikasi berikutnya</Button>}
  </div>;
}
const time=(value:number|null)=>value===null?"":`${String(Math.floor(value/60)).padStart(2,"0")}:${String(value%60).padStart(2,"0")}`;
const minutes=(value:string)=>value?Number(value.slice(0,2))*60+Number(value.slice(3,5)):null;

export function NotificationSettings({initial}:{initial:Preferences}) {
  const [preferences,setPreferences]=useState(initial);
  const [devices,setDevices]=useState<Device[]>([]);
  const [key,setKey]=useState<string|null>();
  const [permission,setPermission]=useState<NotificationPermission>();
  const [support,setSupport]=useState({supported:false,needsInstall:false});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string>();
  const [success,setSuccess]=useState<string>();
  function refresh() {void readDevices().then(data=>{setDevices(data.devices);setKey(data.publicKey);}).catch(()=>setError("Daftar perangkat belum tersedia."));}
  useEffect(()=>{
    let active=true;
    const check=()=>{
      setSupport({supported:pushCapable(),needsInstall:iOS()&&!standalone()});
      setPermission("Notification" in window?Notification.permission:undefined);
      void readDevices().then(data=>{if(active){setDevices(data.devices);setKey(data.publicKey);}}).catch(()=>{if(active)setError("Daftar perangkat belum tersedia.");});
    };
    check();window.addEventListener("focus",check);
    return ()=>{active=false;window.removeEventListener("focus",check);};
  },[]);

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const checked=settings.safeParse({
      enabled:form.has("enabled"), detailed:form.has("detailed"),
      categories:Object.fromEntries(categories.map(key=>[key,form.has(key)])),
      quietStart:minutes(fieldText(form,"quietStart")),quietEnd:minutes(fieldText(form,"quietEnd")),
      timezone:fieldText(form,"timezone"),cooldownMinutes:Number(fieldText(form,"cooldown")),
    });
    if(!checked.success){setError("Periksa zona waktu, jam tenang, dan jeda notifikasi.");return;}
    setBusy(true);setSuccess(undefined);setError(undefined);
    try{
      const response=await fetch("/api/notifications/preferences",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(checked.data)});
      if(!response.ok)throw new Error();
      setPreferences(checked.data);setSuccess("Preferensi tersimpan.");
    }catch{setError("Preferensi belum tersimpan. Coba lagi.");}
    finally{setBusy(false);}
  }
  async function enroll() {
    if(!key||!pushCapable()||Notification.permission==="denied")return;
    setBusy(true);setError(undefined);setSuccess(undefined);
    try{
      const permission=await enrollDevice(key);
      setPermission(permission);
      if(permission==="granted"){setSuccess("Perangkat terdaftar untuk push.");refresh();}
    } catch {setError("Perangkat belum dapat didaftarkan. Periksa koneksi dan izin browser.");}
    finally {setBusy(false);}
  }
  async function remove(device:Device) {
    setBusy(true);setError(undefined);
    try{await removeDevice(device.id,Boolean(device.current));setSuccess("Perangkat dihapus.");refresh();}
    catch{setError("Perangkat belum dapat dihapus.");}
    finally{setBusy(false);}
  }

  return <div className="view">
    <Link className="button justify-self-start" data-variant="outline" href="/notifications">Kembali ke notifikasi</Link>
    <Feedback text={error} error/><Feedback text={success}/>
    <Card className="form-stack"><h2>Perangkat Web Push</h2>
      {support.needsInstall?<p className="form-note">Di iPhone, pasang Compound dari menu Bagikan → Tambahkan ke Layar Utama, lalu buka dari ikonnya.</p>:
        !support.supported?<p className="form-note">Web Push belum didukung di konteks ini. Riwayat notifikasi tetap tersedia.</p>:null}
      {permission==="denied"&&<p className="form-note">Izin ditolak. Ubah izin untuk Compound di Pengaturan → Notifikasi pada iPhone, atau di izin situs browser.</p>}
      {key===null&&<p className="form-note">Web Push menunggu konfigurasi server.</p>}
      <Button className="justify-self-start" disabled={busy||!support.supported||permission==="denied"||!key}
        onClick={()=>void enroll()}><Smartphone size={18} aria-hidden/>{devices.some(device=>device.current&&device.active)?"Perbarui perangkat ini":"Aktifkan push di perangkat ini"}</Button>
      {devices.map(device=><div className="row" key={device.id}><span className="row-copy">
        <b>{device.current?"Perangkat ini":"Perangkat lain"}</b>
        <small>{device.active?"Aktif":"Nonaktif"} · {date(device.lastSeenAt,preferences.timezone)}</small>
      </span><Button variant="outline" disabled={busy} onClick={()=>void remove(device)}>Hapus</Button></div>)}
    </Card>
    <Card><form className="form-stack notification-preferences" onSubmit={save}>
      <h2>Preferensi push</h2>
      <label className="row"><input type="checkbox" name="enabled" defaultChecked={preferences.enabled}/> Aktifkan push</label>
      <fieldset className="field"><legend className="field-label">Kategori push</legend>
        {categories.map(key=><label className="row" key={key}><input type="checkbox" name={key} defaultChecked={preferences.categories[key]}/>{labels[key]}</label>)}</fieldset>
      <label className="row"><input type="checkbox" name="detailed" defaultChecked={preferences.detailed}/> Tampilkan nominal di pratinjau</label>
      <p className="subtle">Secara bawaan pratinjau bersifat umum. Nominal dapat terlihat pada layar terkunci jika diaktifkan.</p>
      <div className="tile-grid"><Field id="quietStart" label="Mulai jam tenang"><input id="quietStart" name="quietStart" type="time" className="field-control" defaultValue={time(preferences.quietStart)}/></Field>
        <Field id="quietEnd" label="Akhir jam tenang"><input id="quietEnd" name="quietEnd" type="time" className="field-control" defaultValue={time(preferences.quietEnd)}/></Field></div>
      <p className="subtle">Push ditunda hingga jam tenang berakhir. Riwayat tetap tersedia.</p>
      <Field id="push-timezone" label="Zona waktu notifikasi"><input id="push-timezone" name="timezone" className="field-control" defaultValue={preferences.timezone} required/></Field>
      <Field id="push-cooldown" label="Jeda peringatan gagal sinkronisasi (menit)"><input id="push-cooldown" name="cooldown" className="field-control" type="number" min={15} max={1440} defaultValue={preferences.cooldownMinutes} required/></Field>
      <Button type="submit" disabled={busy}>Simpan preferensi notifikasi</Button>
    </form></Card>
  </div>;
}
