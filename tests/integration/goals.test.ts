import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { localSupabase } from "../fixtures/supabase";
import type { Wealth } from "../../src/modules/goals/contracts";
import { goalMetrics } from "../../src/modules/goals/math";

test("M4 owner goals share the ledger and budget with no duplicate assets",async t=>{
  const {provision,anonymous,sql}=localSupabase();
  const owner=await provision("Pemilik Uji");
  t.after(owner.remove);
  const client=anonymous();
  assert.ifError((await client.auth.signInWithPassword(owner)).error);
  async function rpc<T>(fn:string,args?:object) {
    const {data,error}=await client.rpc(fn,args);
    if(error)throw new Error(error.message);
    return data as T;
  }
  const ledger=<T>(operation:string,payload:object)=>rpc<T>("ledger_command",{operation,command_key:randomUUID(),payload});
  const goal=(operation:string,payload:object, key=randomUUID())=>rpc<{id:string;transactionId:string|null}>("goal_command",{operation,command_key:key,payload});
  const read=(id?:string)=>rpc<Wealth>("wealth_snapshot",id?{goal_detail:id}:{});
  const opening=new Date(Date.now()-86400000*2).toISOString();
  const at=new Date(Date.now()-500).toISOString();
  const bank=await ledger<{id:string}>("wallet.create",{name:"Kas",type:"BANK",opening:{observedAt:opening,amountIdr:"2000000"}});
  const reserves=await ledger<{id:string}>("wallet.create",{name:"Cadangan",type:"SAVINGS",protected:true,opening:{observedAt:opening,amountIdr:"4000000"}});
  const dedicated=await ledger<{id:string}>("wallet.create",{name:"Tujuan",type:"SAVINGS",protected:true,opening:{observedAt:opening,amountIdr:"0"}});
  const config={name:"Dana darurat",description:"",kind:"emergency",measurement:"funded",targetIdr:"1",contributionIdr:"0",priority:1,
    formula:true,essentialIdr:"2300000",coverageMonths:6,milestones:["2000000"],includeEmergency:true,primary:false,walletIds:[reserves.id]};
  const emergency=await goal("create",{goal:config});
  const aggregate=await goal("create",{goal:{...config,kind:"wealth",measurement:"savings",formula:false,targetIdr:"100000000",
    primary:true,walletIds:[reserves.id,reserves.id]}});
  const custom=await goal("create",{goal:{...config,kind:"savings",name:"Tujuan belanja",formula:false,targetIdr:"800000",
    milestones:[],dedicatedWalletId:dedicated.id,walletIds:[]}});

  await t.test("A, B and G: reserve protected cash once and compute aggregate savings",async()=>{
    const key=randomUUID();
    const op={id:emergency.id,walletId:reserves.id,amountIdr:"4000000"};
    await goal("allocate",op,key);
    await goal("allocate",op,key);
    const snapshot=await read();
    assert.deepEqual(snapshot.budget.totals,{
      assetsIdr:"6000000",liabilitiesIdr:"0",netWorthIdr:"6000000",incomeIdr:"0",expensesIdr:"0",
      protectedIdr:"4000000",spendableIdr:"2000000",netCashFlowIdr:"0",
    });
    const emergencyView=snapshot.goals.find(g=>g.id===emergency.id)!;
    assert.equal(emergencyView.progressIdr,"4000000");
    assert.equal(emergencyView.targetIdr,"13800000");
    assert.equal(goalMetrics(emergencyView).coverage,"1.74");
    assert.ok(emergencyView.reached["2000000"]);
    const aggregateView=snapshot.goals.find(g=>g.id===aggregate.id)!;
    assert.equal(aggregateView.progressIdr,"4000000");
    assert.equal(aggregateView.walletIds.length,1);
    await goal("edit",{id:aggregate.id,goal:{...config,kind:"wealth",measurement:"savings",formula:false,targetIdr:"100000000",
      primary:true,includeEmergency:false,walletIds:[reserves.id]}});
    assert.equal((await read(aggregate.id)).goals[0].progressIdr,"0");
    await assert.rejects(goal("allocate",{id:custom.id,walletId:reserves.id,amountIdr:"1"}),/goal_insufficient/);
    assert.equal((await read(emergency.id)).history.length,1);
  });

  await t.test("wallet protection, concurrency, transfer, reversal and completion",async()=>{
    const competing={id:custom.id,walletId:bank.id,amountIdr:"1500000"};
    const race=await Promise.allSettled([goal("allocate",competing),goal("allocate",competing)]);
    assert.equal(race.filter(r=>r.status==="fulfilled").length,1);
    let snapshot=await read(custom.id);
    assert.equal(snapshot.budget.totals.spendableIdr,"500000");
    assert.equal(snapshot.budget.totals.protectedIdr,"5500000");
    assert.equal(snapshot.budget.wallets.find(w=>w.id===bank.id)?.balanceIdr,"2000000");
    await goal("complete",{id:custom.id});
    await goal("resume",{id:custom.id});
    await goal("release",{id:custom.id,walletId:bank.id,amountIdr:"1500000"});
    await assert.rejects(ledger("wallet.update",{id:dedicated.id,protected:false}),/goal_wallet_protected/);
    const transfer=await goal("contribute",{id:custom.id,walletId:bank.id,amountIdr:"500000"});
    snapshot=await read(custom.id);
    assert.equal(snapshot.budget.totals.spendableIdr,"1500000");
    assert.equal(snapshot.budget.totals.protectedIdr,"4500000");
    assert.equal(snapshot.budget.totals.netWorthIdr,"6000000");
    assert.equal(snapshot.goals[0].progressIdr,"500000");
    await assert.rejects(goal("complete",{id:custom.id}),/goal_target_pending/);
    await goal("release",{id:custom.id,walletId:dedicated.id,amountIdr:"500000"});
    await ledger("transaction.reverse",{id:transfer.transactionId});
    assert.equal((await read(custom.id)).goals[0].progressIdr,"0");
    const renewed=await goal("contribute",{id:custom.id,walletId:bank.id,amountIdr:"100000"});
    assert.equal((await read(custom.id)).goals[0].progressIdr,"100000");
    await ledger("transaction.reverse",{id:renewed.transactionId});
    await goal("pause",{id:custom.id});
    await assert.rejects(goal("allocate",{id:custom.id,walletId:bank.id,amountIdr:"1"}),/goal_inactive/);
    await goal("archive",{id:custom.id});
    await ledger("wallet.archive",{id:dedicated.id});
    const history=await read(custom.id);
    assert.equal(history.goals[0].status,"archived");
    assert.equal(history.history.find(row=>row.transactionId===transfer.transactionId)?.effectiveIdr,"0");
  });

  await t.test("liabilities and historical cutoffs, ownership and default-denied tables",async()=>{
    const loan=await ledger<{id:string}>("wallet.create",{name:"Utang",type:"LIABILITY",opening:{observedAt:opening,amountIdr:"100000"}});
    await ledger("transaction.create",{transaction:{type:"EXPENSE",walletId:loan.id,amountIdr:"10000",effectiveAt:at}});
    const snapshot=await read();
    assert.equal(snapshot.budget.totals.liabilitiesIdr,"110000");
    assert.equal(snapshot.budget.totals.netWorthIdr,"5890000");
    assert.equal(snapshot.periods.at(-1)?.netWorthIdr,snapshot.budget.netWorthHistory.at(-1)?.netWorthIdr);
    const yesterday=sql("select ((now() at time zone 'Asia/Jakarta')::date-1)::text");
    const past=await rpc<Wealth>("wealth_snapshot",{requested_on:yesterday});
    assert.equal(past.budget.totals.netWorthIdr,"5900000");
    assert.equal(past.goals.length,0);
    for(const table of ["financial_goals","goal_wallets","goal_contributions","goal_projection_settings","goal_milestone_events"])
      assert.ok((await client.from(table).select("*")).error);
    assert.ok((await anonymous().rpc("wealth_snapshot")).error);
    const other=await provision(); t.after(other.remove);
    const outsider=anonymous();
    assert.ifError((await outsider.auth.signInWithPassword(other)).error);
    assert.ok((await outsider.rpc("goal_command",{operation:"archive",command_key:randomUUID(),payload:{id:emergency.id}})).error);
    assert.ok((await outsider.rpc("wealth_snapshot",{goal_detail:emergency.id})).error);
  });
});
