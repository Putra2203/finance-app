"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Crosshair, Flag, ShieldCheck, TrendingUp } from "lucide-react";
import { Button, Card, EmptyState, Field } from "@/components/ui/primitives";
import { Feedback, FormFooter, Sheet, fieldText, useLedgerAction } from "@/modules/ledger/activity/interaction";
import { money } from "@/modules/ledger/domain/presentation";
import { MoneyChart } from "@/modules/budget/dashboard/chart";
import { summarize } from "@/modules/budget/summary";
import type { Account } from "@/modules/account/settings/schema";
import { funding, goalDraft, kinds, measurements, projectionInput, type Goal, type GoalDraft, type GoalHistory, type ProjectionInput, type Wealth } from "./contracts";
import { goalMetrics, projectWealth } from "./math";

const kindLabel = {emergency:"Dana darurat",wealth:"Target kekayaan",savings:"Target tabungan",purchase:"Target pembelian",custom:"Tujuan khusus"};
const measureLabel = {funded:"Dana yang dialokasikan",net_worth:"Kekayaan bersih",savings:"Tabungan yang memenuhi syarat",liquid:"Aset likuid"};
const statusLabel = {active:"Aktif",paused:"Dijeda",completed:"Selesai",archived:"Diarsipkan"};
const tabs = {overview:"Ringkasan",goals:"Tujuan",portfolio:"Portofolio",projection:"Proyeksi"} as const;
export type WealthTab = keyof typeof tabs;
type Settings = Account["settings"];
type Action = ReturnType<typeof useLedgerAction>;
const rp = (amount: string) => money(amount, "id-ID");
const showDate = (date: string) => new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(date));
const primaryMilestones = ["10000000","25000000","50000000","75000000","100000000"];

function Tiles({ entries }: {entries: [string, ReactNode][]}) {
  return <div className="tile-grid">{entries.map(([label,value])=><div className="tile" key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>;
}
function Progress({goal}: {goal:Goal}) {
  const {percent}=goalMetrics(goal);
  return <><progress className="finance-progress" max={100} value={Math.min(100,Number(percent))} aria-label={`Kemajuan ${goal.name}`} />
    <p className="subtle">{percent?.replace(".",",")}% · {rp(goal.progressIdr)} / {rp(goal.targetIdr)}</p></>;
}
function goalEstimate(goal: Goal,on:string) {
  return projectWealth(on,goal.progressIdr,goal.targetIdr,goal.targetDate,{
    ...blankProjection, mode:"conservative",plannedIdr:goal.contributionIdr,
  });
}
const blankProjection: ProjectionInput = {
  mode:"expected",salaryIdr:"0",livingIdr:"0",extraExpensesIdr:"0",extraIncomeIdr:"0",bonusIdr:"0",bonusFrequency:0,bonusMonths:[],
};
export function GoalCard({goal,on}: {goal:Goal;on:string}) {
  const Icon=goal.kind==="emergency"?ShieldCheck:goal.kind==="wealth"?Crosshair:Flag;
  const estimate=goalEstimate(goal,on);
  return <Card className="form-stack"><Link className="row" href={`/wealth/goals/${goal.id}`}>
    <span className="icon-well"><Icon size={19} aria-hidden /></span><span className="row-copy"><b>{goal.name}</b><small>{measureLabel[goal.measurement]} · {statusLabel[goal.status]}</small></span>
  </Link><Progress goal={goal}/><p className="subtle">{estimate.completion ? `Perkiraan ${showDate(estimate.completion)}` : "Perkiraan selesai belum tersedia"}</p></Card>;
}

export function WealthPane({data,tab,settings,goal}: {data:Wealth;tab:WealthTab;settings:Settings;goal?:Goal}) {
  const [editing,setEditing]=useState<Goal | GoalDraft>();
  const [range,setRange]=useState(6);
  const action=useLedgerAction();
  const summary=summarize(data.budget);
  const available=data.goals.filter(g=>g.status!=="archived");
  const primary=available.find(g=>g.primary);
  const emergency=available.find(g=>g.kind==="emergency");
  const active=available.filter(g=>g.status==="active");
  const end=data.periods.at(-1), previous=data.periods.at(-2);
  const growth=end && previous ? (BigInt(end.netWorthIdr)-BigInt(previous.netWorthIdr)).toString() : null;

  function suggestion(kind: "wealth"|"emergency"): GoalDraft {
    const targetIdr=kind==="wealth"?settings.wealthTargetIdr:settings.emergencyTargetIdr;
    return {kind,name:kind==="wealth"?"Target kekayaan pertama":"Dana darurat",description:"",
      targetIdr,measurement:kind==="wealth"?"net_worth":"funded",contributionIdr:"0",priority:1,
      formula:false,essentialIdr:kind==="emergency"?settings.livingBudgetIdr:undefined,coverageMonths:kind==="emergency"?6:undefined,
      includeEmergency:true,primary:kind==="wealth",walletIds:[],
      milestones:kind==="wealth"?[...new Set([...primaryMilestones.filter(value=>BigInt(value)<=BigInt(targetIdr)),targetIdr])]:[]};
  }
  const newGoal: GoalDraft = {...suggestion("emergency"),name:"",targetIdr:"",kind:"savings",essentialIdr:undefined,coverageMonths:undefined};
  function close() {setEditing(undefined);action.setError(undefined);}
  return <div className="view">
    <nav className="ledger-tabs wealth-tabs" aria-label="Bagian kekayaan">{Object.entries(tabs).map(([key,label])=>
      <Link key={key} href={key==="overview"?"/wealth":`/wealth?tab=${key}`} aria-current={tab===key?"page":undefined}>{label}</Link>)}</nav>
    <Feedback text={action.success}/>
    {goal ? <GoalDetail goal={goal} data={data} action={action} edit={()=>setEditing(goal)} /> : <>
      {tab==="overview" && <>
        <section className="hero"><h2 className="label">Total kekayaan bersih</h2><p className="amount my-2">{rp(summary.totals.netWorthIdr)}</p>
          <p className="subtle">{growth===null?"Perubahan bulanan belum tersedia":`Perubahan bulan ini · ${rp(growth)}`}</p>
          <Tiles entries={[["Total aset",rp(summary.totals.assetsIdr)],["Total kewajiban",rp(summary.totals.liabilitiesIdr)]]}/></section>
        <div className="columns">
          <div className="view"><div className="ledger-actions" aria-label="Rentang riwayat">
            {[6,12].map(n=><Button key={n} aria-pressed={range===n} variant={range===n?"primary":"outline"} onClick={()=>setRange(n)}>{n} bulan</Button>)}
          </div><MoneyChart title="Riwayat kekayaan bersih" rows={data.periods.slice(-range)} series={[{key:"netWorthIdr",label:"Kekayaan bersih",color:"var(--brand)"}]}/></div>
          <Card className="form-stack"><h2>Distribusi dana</h2><Tiles entries={[
            ["Aset likuid",rp(data.cash.liquidIdr)],["Tabungan terlindungi",rp(summary.totals.protectedIdr)],
            ["Dana dialokasikan",rp(data.cash.allocatedIdr)],["Dana belum dialokasikan",rp(data.cash.unallocatedIdr)],
            ["Saldo terlindungi umum",rp(data.cash.generalProtectedIdr)],["Dana belanja",rp(summary.totals.spendableIdr)],
            ["Tabungan bersih bulan ini",rp(summary.savingsIdr)],["Tingkat tabungan",summary.savingRate===null?"—":`${summary.savingRate}%`],
          ]}/></Card>
          {emergency?<GoalCard goal={emergency} on={summary.on}/>:<Card className="form-stack"><h2>Dana darurat</h2>
            <Button onClick={()=>setEditing(suggestion("emergency"))}>Siapkan dana darurat</Button></Card>}
          {primary?<Card className="form-stack"><h2>Target utama</h2><Link href={`/wealth/goals/${primary.id}`}>{primary.name}</Link>
            <Progress goal={primary}/><p>Sisa {rp(goalMetrics(primary).remainingIdr)}</p></Card>:
            <Card className="form-stack"><h2>Target utama</h2><Button onClick={()=>setEditing(suggestion("wealth"))}>Siapkan target utama</Button></Card>}
        </div>
        {active.length>0&&<section className="view"><h2>Tujuan aktif</h2><div className="columns">{active.map(g=><GoalCard key={g.id} goal={g} on={summary.on}/>)}</div></section>}
      </>}
      {tab==="goals" && <>
        <div className="ledger-actions"><Button onClick={()=>setEditing(newGoal)}>Buat tujuan</Button>
          {!emergency&&<Button variant="outline" onClick={()=>setEditing(suggestion("emergency"))}>Siapkan dana darurat</Button>}
          {!primary&&<Button variant="outline" onClick={()=>setEditing(suggestion("wealth"))}>Siapkan target utama</Button>}</div>
        {!available.length&&<EmptyState icon={Flag} title="Belum ada tujuan" description="Buat tujuan untuk mengalokasikan dana dan melihat kemajuannya."/>}
        <div className="columns">{available.map(g=><GoalCard key={g.id} goal={g} on={summary.on}/>)}</div>
        {data.goals.some(g=>g.status==="archived")&&<details><summary>Tujuan diarsipkan</summary>
          <div className="columns">{data.goals.filter(g=>g.status==="archived").map(g=><GoalCard key={g.id} goal={g} on={summary.on}/>)}</div></details>}
      </>}
      {tab==="portfolio"&&<EmptyState icon={TrendingUp} title="Portofolio investasi" description="Pelacakan portofolio tersedia pada tahap investasi."/>}
      {tab==="projection"&&<Projection data={data} settings={settings} primary={primary} action={action}/>}
    </>}
    {editing&&<GoalForm goal={editing} wallets={data.budget.wallets} action={action} close={close}/>}
  </div>;
}

type Wallets = Wealth["budget"]["wallets"];
function Input({name,label,value,type="text",required=false}: {name:string;label:string;value?:string|number|null;type?:string;required?:boolean}) {
  return <Field id={name} label={label}><input className="field-control" id={name} name={name} type={type} defaultValue={value??""} required={required}
    inputMode={name.endsWith("Idr")?"numeric":undefined}/></Field>;
}
function GoalForm({goal,wallets,action,close}: {goal:Goal|GoalDraft;wallets:Wallets;action:Action;close:()=>void}) {
  const editing="id" in goal;
  const [kind,setKind]=useState(goal.kind);
  const [metric,setMetric]=useState(goal.measurement);
  const [formula,setFormula]=useState(goal.formula);
  const eligible=wallets.filter(w=>!w.archivedAt && w.type!=="INVESTMENT" && w.type!=="LIABILITY");

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f=new FormData(event.currentTarget), value=(key:string)=>fieldText(f,key);
    const parsed=goalDraft.safeParse({
      name:value("name"),description:value("description"),kind,measurement:metric,
      targetIdr:formula&&kind==="emergency"?goal.targetIdr:value("targetIdr"),contributionIdr:value("contributionIdr"),
      targetDate:value("targetDate")||undefined,priority:Number(value("priority")),
      essentialIdr:value("essentialIdr")||undefined,coverageMonths:value("coverageMonths")?Number(value("coverageMonths")):undefined,
      formula:kind==="emergency"&&formula,primary:f.has("primary"),includeEmergency:metric==="funded"||f.has("includeEmergency"),
      walletIds:f.getAll("walletIds").map(String),dedicatedWalletId:value("dedicatedWalletId")||undefined,
      milestones:value("milestones").split(",").map(v=>v.trim()).filter(Boolean),
    });
    if(!parsed.success){action.setError("Periksa target, dompet, dan nominal rupiah bulat.");return;}
    if(await action.run(editing?`/api/goals/${goal.id}`:"/api/goals",editing?"PATCH":"POST",{goal:parsed.data})){
      close();action.saved("Tujuan tersimpan.");
    }
  }
  return <Sheet title={editing?"Edit tujuan":"Buat tujuan"} close={close}>
    <form className="ledger-sheet-form" onSubmit={save}><div className="ledger-sheet-body form-stack">
      <Input name="name" label="Nama tujuan" value={goal.name} required/><Input name="description" label="Deskripsi" value={goal.description}/>
      <Field id="kind" label="Jenis tujuan"><select id="kind" className="field-control" value={kind} disabled={editing}
        onChange={e=>{const next=e.target.value as Goal["kind"];setKind(next);setMetric(next==="wealth"?"net_worth":"funded");}}>
        {kinds.map(k=><option key={k} value={k}>{kindLabel[k]}</option>)}</select></Field>
      <Field id="metric" label="Dasar pengukuran"><select id="metric" className="field-control" value={metric}
        disabled={editing||kind==="emergency"||kind==="purchase"} onChange={e=>setMetric(e.target.value as Goal["measurement"])}>
        {measurements.filter(m=>kind!=="wealth"||m!=="funded").map(m=><option key={m} value={m}>{measureLabel[m]}</option>)}</select></Field>
      {kind==="emergency"&&<>
        <Input name="essentialIdr" label="Biaya pokok per bulan (Rp)" value={goal.essentialIdr}/>
        <Input name="coverageMonths" label="Target perlindungan (bulan)" type="number" value={goal.coverageMonths}/>
        <label className="row"><input type="checkbox" checked={formula} onChange={e=>setFormula(e.target.checked)}/> Hitung target dari biaya pokok dan bulan</label>
      </>}
      {!(kind==="emergency"&&formula)&&<Input name="targetIdr" label="Target (Rp)" value={goal.targetIdr} required/>}
      <Input name="targetDate" label="Tanggal target" type="date" value={goal.targetDate}/>
      <Input name="contributionIdr" label="Rencana kontribusi bulanan (Rp)" value={goal.contributionIdr} required/>
      <Input name="priority" label="Prioritas (1 tertinggi, 5 terendah)" type="number" value={goal.priority} required/>
      {metric!=="funded"&&<><label className="row"><input type="checkbox" name="primary" defaultChecked={goal.primary}/> Target utama</label>
        <label className="row"><input type="checkbox" name="includeEmergency" defaultChecked={goal.includeEmergency}/> Sertakan dana darurat</label></>}
      {(metric==="funded"||metric==="savings")&&<fieldset className="field"><legend className="field-label">Dompet terkait (opsional)</legend>
        {eligible.map(w=><label className="row" key={w.id}><input type="checkbox" name="walletIds" value={w.id} defaultChecked={goal.walletIds.includes(w.id)}/>{w.name}</label>)}</fieldset>}
      {metric==="funded"&&<Field id="dedicatedWalletId" label="Dompet terlindungi khusus untuk transfer (opsional)">
        {editing&&goal.dedicatedWalletId&&<input type="hidden" name="dedicatedWalletId" value={goal.dedicatedWalletId}/>}
        <select id="dedicatedWalletId" name="dedicatedWalletId" className="field-control" defaultValue={goal.dedicatedWalletId??""} disabled={editing}>
          <option value="">Tanpa dompet khusus</option>{eligible.filter(w=>w.protected).map(w=><option value={w.id} key={w.id}>{w.name}</option>)}</select></Field>}
      <Input name="milestones" label="Tonggak dalam rupiah, dipisah koma" value={goal.milestones.join(", ")}/>
      <Feedback text={action.error} error/>
    </div><FormFooter close={close} pending={action.pending} label="Simpan tujuan"/></form>
  </Sheet>;
}

type Move = "allocate"|"release"|"contribute";
function GoalDetail({goal,data,action,edit}: {goal:Goal;data:Wealth;action:Action;edit:()=>void}) {
  const [step,setStep]=useState<Move|"archive">();
  const [more,setMore]=useState<GoalHistory[]>([]);
  const [done,setDone]=useState(false);
  const [loading,setLoading]=useState(false);
  const metrics=goalMetrics(goal);
  const estimate=goalEstimate(goal,data.budget.on);
  const funded=goal.measurement==="funded";
  const isArchived=goal.status==="archived";
  const history=[...data.history,...more.filter(item=>!data.history.some(row=>row.id===item.id))];
  const gap=goal.claims.reduce((sum,c)=>sum+BigInt(c.claimedIdr)-BigInt(c.fundedIdr),0n);
  const clear=()=>{setStep(undefined);action.setError(undefined);};
  const path=`/api/goals/${goal.id}`;
  const moveLabel={allocate:"Alokasikan dana",release:"Lepaskan alokasi",contribute:"Transfer kontribusi"};

  async function change(state:string) {
    if(await action.run(path,"PATCH",{action:state})){clear();action.saved("Status tujuan diperbarui.");}
  }
  async function move(event:FormEvent<HTMLFormElement>, kind:Move) {
    event.preventDefault();
    const f=new FormData(event.currentTarget);
    const draft=funding.safeParse({action:kind,walletId:fieldText(f,"walletId"),amountIdr:fieldText(f,"amountIdr")});
    if(!draft.success){action.setError("Periksa dompet dan nominal rupiah.");return;}
    if(await action.run(path+"/contributions","POST",draft.data)){clear();action.saved("Dana tujuan diperbarui.");}
  }
  async function loadMore() {
    const last=history.at(-1);
    if(!last) return;
    setLoading(true);
    try {
      const q=new URLSearchParams({before:last.day,beforeId:last.id});
      const response=await fetch(path+"?"+q,{cache:"no-store"});
      if(!response.ok)throw new Error();
      const {data:page}=await response.json() as {data:{history:GoalHistory[];next:object|null}};
      setMore(list=>[...list,...page.history]);setDone(!page.next);
    } catch { action.setError("Riwayat belum dapat dimuat."); }
    finally {setLoading(false);}
  }
  const wallets=data.budget.wallets.filter(w=>!w.archivedAt && w.type!=="LIABILITY" && w.type!=="INVESTMENT"
    && (step==="contribute"?w.id!==goal.dedicatedWalletId:step==="release"?goal.claims.some(c=>c.walletId===w.id):
      !goal.walletIds.length||goal.walletIds.includes(w.id)));

  return <>
    <section className="hero"><p className="label">{kindLabel[goal.kind]} · {statusLabel[goal.status]}</p>
      <h2>{goal.name}</h2><p className="amount my-2">{rp(goal.progressIdr)}</p>
      <Progress goal={goal}/>{goal.description&&<p>{goal.description}</p>}
    </section>
    <div className="columns">
      <Card className="form-stack"><h2>Rincian tujuan</h2>
        <p className="subtle">{measureLabel[goal.measurement]}{funded?"":goal.includeEmergency?" · Termasuk dana darurat":" · Di luar dana darurat"}</p>
        <Tiles entries={[["Target",rp(goal.targetIdr)],["Kekurangan dana",rp(metrics.remainingIdr)],
          ["Prioritas",goal.priority],["Tanggal target",goal.targetDate?showDate(goal.targetDate):"—"],
          ["Dibuat",showDate(goal.createdAt)],["Selesai",goal.completedAt?showDate(goal.completedAt):"—"],
          ["Rencana per bulan",rp(goal.contributionIdr)],["Perkiraan selesai",goal.completedAt?showDate(goal.completedAt):estimate.completion?showDate(estimate.completion):"—"],
          ["Perlu per bulan",estimate.requiredMonthlyIdr===null?"—":rp(estimate.requiredMonthlyIdr)],
          ["Kekurangan pada tenggat",estimate.shortfallIdr===null?"—":rp(estimate.shortfallIdr)],
        ]}/>
        {gap>0n&&!isArchived&&<p className="form-note" role="status">Saldo dompet kurang {rp(gap.toString())} untuk mendanai semua alokasi tujuan ini.</p>}
      </Card>
      {goal.kind==="emergency"&&<Card className="form-stack"><h2>Perlindungan dana darurat</h2><Tiles entries={[
        ["Biaya pokok per bulan",goal.essentialIdr?rp(goal.essentialIdr):"—"],["Cakupan aktual",metrics.coverage?`${metrics.coverage.replace(".",",")} bulan`:"—"],
        ["Target cakupan",goal.coverageMonths?`${goal.coverageMonths} bulan`:"—"],["Dasar target",goal.formula?"Biaya pokok × bulan":"Nominal khusus"],
      ]}/></Card>}
      {goal.milestones.length>0&&<Card className="form-stack"><h2>Tonggak</h2>
        {goal.milestones.map(amount=><div className="row" key={amount}><b>{rp(amount)}</b>
          <span className="subtle">{goal.reached[amount]?`Tercapai ${showDate(goal.reached[amount])}`:"Belum tercapai"}</span></div>)}</Card>}
    </div>
    {!isArchived&&<div className="ledger-actions">
      {funded&&goal.status==="active"&&<><Button onClick={()=>setStep("allocate")}>Alokasikan dana</Button>
        {goal.dedicatedWalletId&&<Button variant="outline" onClick={()=>setStep("contribute")}>Transfer kontribusi</Button>}</>}
      {funded&&goal.claims.length>0&&<Button variant="outline" onClick={()=>setStep("release")}>Lepaskan alokasi</Button>}
      <Button variant="outline" onClick={edit}>Edit tujuan</Button>
      {goal.status==="active"?<Button variant="outline" disabled={action.pending} onClick={()=>void change("pause")}>Jeda</Button>:
        <Button variant="outline" disabled={action.pending} onClick={()=>void change("resume")}>Aktifkan kembali</Button>}
      {goal.status!=="completed"&&<Button variant="secondary" disabled={action.pending||!metrics.reached} onClick={()=>void change("complete")}>Tandai selesai</Button>}
      <Button variant="danger" onClick={()=>setStep("archive")}>Arsipkan tujuan</Button>
    </div>}
    {!step&&<Feedback text={action.error} error/>}
    {funded&&<Card className="form-stack"><h2>Riwayat kontribusi</h2>{!history.length&&<p className="subtle">Belum ada alokasi atau transfer.</p>}
      {history.map(item=><div className="row" key={item.id}><span className="row-copy"><b>{item.walletName}</b>
        <small>{showDate(item.day)} · {item.transactionId?"Transfer ledger":BigInt(item.amountIdr)<0n?"Pelepasan":"Alokasi"}</small></span>
        <span>{rp(item.effectiveIdr)}{item.effectiveIdr!==item.amountIdr&&<small className="block subtle">Awal {rp(item.amountIdr)}</small>}</span></div>)}
      {!done&&history.length>=25&&<Button variant="outline" disabled={loading} onClick={()=>void loadMore()}>Muat riwayat berikutnya</Button>}</Card>}
    {step==="archive"&&<Sheet title="Arsipkan tujuan?" close={clear} compact><div className="ledger-sheet-body form-stack">
      <p>Alokasi tujuan dilepas. Riwayat dan transaksi dompet tetap tersedia.</p>
      <Feedback text={action.error} error/><Button variant="danger" disabled={action.pending} onClick={()=>void change("archive")}>Arsipkan tujuan</Button>
    </div></Sheet>}
    {step&&step!=="archive"&&<Sheet title={moveLabel[step]} close={clear}><form className="ledger-sheet-form" onSubmit={e=>void move(e,step)}>
      <div className="ledger-sheet-body form-stack">
        <p className="subtle">{step==="allocate"?"Dana tetap di dompet dan dilindungi untuk tujuan ini.":step==="release"?
          "Saldo dompet tetap sama. Perlindungan umum yang ada tetap berlaku.":"Dana dipindahkan ke dompet terlindungi khusus."}</p>
        <Field id="walletId" label="Dompet"><select className="field-control" id="walletId" name="walletId" required>
          <option value="">Pilih dompet</option>{wallets.map(w=><option key={w.id} value={w.id}>{w.name} · {rp(step==="release"?
            goal.claims.find(c=>c.walletId===w.id)?.claimedIdr??"0":w.allocatableIdr??w.balanceIdr)}</option>)}</select></Field>
        <Input name="amountIdr" label="Nominal (Rp)" required/><Feedback text={action.error} error/>
      </div><FormFooter close={clear} pending={action.pending} label={moveLabel[step]}/></form></Sheet>}
  </>;
}

function Projection({data,settings,primary,action}: {data:Wealth;settings:Settings;primary?:Goal;action:Action}) {
  const saved=data.projection;
  const planned:ProjectionInput=saved?{...saved,plannedIdr:saved.plannedIdr??undefined}:{
    ...blankProjection,salaryIdr:settings.salaryIdr,livingIdr:settings.livingBudgetIdr,bonusIdr:settings.maximumBonusIdr,bonusFrequency:settings.bonusFrequency,
  };
  const [form,setForm]=useState(false);
  const [on,setOn]=useState(primary?.targetDate??"");
  const [useCustom,setUseCustom]=useState(false);
  const [target,setTarget]=useState(primary?.targetIdr??settings.wealthTargetIdr);
  const [initial,setInitial]=useState(primary?.progressIdr??data.budget.totals.netWorthIdr);
  const targetCheck=goalDraft.shape.targetIdr.safeParse(target);
  const initialCheck=/^-?\d{1,30}$/.test(initial);
  const starting=useCustom&&initialCheck?initial:primary?.progressIdr??data.budget.totals.netWorthIdr;
  const result=projectWealth(data.budget.on,starting,targetCheck.success?targetCheck.data:primary?.targetIdr??settings.wealthTargetIdr,on||null,planned);
  const scenarioModes={conservative:"Konservatif",expected:"Perkiraan",custom:"Kustom"};
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f=new FormData(event.currentTarget), value=(key:string)=>fieldText(f,key);
    const parsed=projectionInput.safeParse({mode:value("mode"),salaryIdr:value("salaryIdr"),livingIdr:value("livingIdr"),
      extraIncomeIdr:value("extraIncomeIdr"),extraExpensesIdr:value("extraExpensesIdr"),bonusIdr:value("bonusIdr"),
      plannedIdr:value("plannedIdr")||undefined,bonusFrequency:Number(value("bonusFrequency")),
      bonusMonths:value("bonusMonths").split(",").map(v=>v.trim()).filter(Boolean).map(Number)});
    if(!parsed.success){action.setError("Periksa nominal dan daftar bulan bonus.");return;}
    if(await action.run("/api/wealth/projection","PATCH",parsed.data)){setForm(false);action.saved("Asumsi proyeksi tersimpan.");}
  }
  const close=()=>{setForm(false);action.setError(undefined);};
  return <>
    <section className="hero"><p className="label">Perkiraan · {scenarioModes[planned.mode]}</p><h2>Proyeksi akhir tahun</h2>
      <p className="amount my-2">{rp(result.yearEndIdr)}</p><p className="subtle">Simulasi arus dana bulanan dengan imbal hasil 0%.</p></section>
    <Card className="form-stack"><h2>Target proyeksi</h2>
      <p className="subtle">{primary?measureLabel[primary.measurement]:"Kekayaan bersih"} aktual {rp(primary?.progressIdr??data.budget.totals.netWorthIdr)}</p>
      <label className="row"><input type="checkbox" checked={useCustom} onChange={e=>setUseCustom(e.target.checked)}/> Gunakan saldo awal simulasi</label>
      {useCustom&&<Field id="projection-initial" label="Saldo awal simulasi (Rp)" error={!initialCheck?"Isi rupiah bulat.":undefined}>
        <input className="field-control" id="projection-initial" value={initial} onChange={e=>setInitial(e.target.value)}/></Field>}
      <div className="tile-grid"><Field id="projection-target" label="Target simulasi (Rp)" error={!targetCheck.success?"Isi nominal positif.":undefined}>
        <input className="field-control" id="projection-target" inputMode="numeric" value={target} onChange={e=>setTarget(e.target.value)}/></Field>
        <Field id="projection-deadline" label="Tanggal target"><input className="field-control" id="projection-deadline" type="date" value={on} onChange={e=>setOn(e.target.value)}/></Field></div>
      <Tiles entries={[["Kontribusi reguler",rp(result.regularIdr)],["Bonus 12 bulan",rp(result.annualBonusIdr)],
        ["Tabungan 12 bulan",rp(result.annualIdr)],["Rata-rata per bulan",rp(result.averageIdr)],
        ["Perkiraan selesai",result.completion?showDate(result.completion):"Tidak tercapai dalam 50 tahun"],
        ["Jumlah kontribusi bulanan",result.contributions??"—"],
        ["Perlu per bulan",result.requiredMonthlyIdr===null?"—":rp(result.requiredMonthlyIdr)],
        ["Kekurangan pada tenggat",result.shortfallIdr===null?"—":rp(result.shortfallIdr)],
      ]}/>
      <Button variant="outline" onClick={()=>setForm(true)}>Ubah asumsi proyeksi</Button>
    </Card>
    <MoneyChart title="Proyeksi 12 bulan" rows={result.rows.map(row=>({...row,day:row.day.slice(0,7)}))} names
      series={[{key:"projectedIdr",label:"Perkiraan akumulasi",color:"var(--brand)"}]}/>
    <Card><details><summary>Rincian kontribusi per bulan</summary><div className="finance-table"><table>
      <thead><tr><th scope="col">Bulan</th><th scope="col">Pendapatan</th><th scope="col">Kontribusi</th><th scope="col">Akumulasi</th></tr></thead>
      <tbody>{result.rows.map(row=><tr key={row.day}><th scope="row">{row.day.slice(0,7)}</th>
        <td>{rp(row.incomeIdr)}</td><td>{rp(row.contributionIdr)}</td><td>{rp(row.projectedIdr)}</td></tr>)}</tbody>
    </table></div></details></Card>
    {form&&<Sheet title="Asumsi proyeksi" close={close}><form className="ledger-sheet-form" onSubmit={submit}>
      <div className="ledger-sheet-body form-stack">
        <Field id="mode" label="Skenario"><select className="field-control" id="mode" name="mode" defaultValue={planned.mode}>
          {Object.entries(scenarioModes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Field>
        <Input name="salaryIdr" label="Pendapatan bulanan (Rp)" value={planned.salaryIdr} required/>
        <Input name="livingIdr" label="Anggaran hidup termasuk transportasi (Rp)" value={planned.livingIdr} required/>
        <Input name="extraIncomeIdr" label="Pendapatan rutin tambahan (Rp)" value={planned.extraIncomeIdr} required/>
        <Input name="extraExpensesIdr" label="Pengeluaran tambahan di luar anggaran hidup (Rp)" value={planned.extraExpensesIdr} required/>
        <Input name="plannedIdr" label="Rencana tabungan reguler (Rp, opsional)" value={planned.plannedIdr}/>
        <Input name="bonusIdr" label="Nominal per bonus (Rp)" value={planned.bonusIdr} required/>
        <Input name="bonusFrequency" label="Bonus per tahun" type="number" value={planned.bonusFrequency} required/>
        <Input name="bonusMonths" label="Jadwal bulanan berulang, pisahkan angka 1–12 dengan koma" value={planned.bonusMonths.join(", ")}/>
        <p className="subtle">Jadwal eksplisit menggantikan frekuensi. Skenario konservatif mengabaikan bonus.</p>
        <Feedback text={action.error} error/>
      </div><FormFooter close={close} pending={action.pending} label="Simpan asumsi"/></form></Sheet>}
  </>;
}
