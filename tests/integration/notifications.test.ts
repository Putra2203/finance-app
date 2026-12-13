import assert from "node:assert/strict";
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { localSupabase } from "../fixtures/supabase";
import { settings, type Notice } from "../../src/modules/notifications/contracts";
import { notificationWorker } from "../../src/modules/notifications/server/data";
import { dispatch, scanBudget } from "../../src/modules/notifications/server/dispatch";

test("M5 commits durable budget and goal events, protects ownership and fences device delivery", async (t) => {
  const { provision, anonymous, sql } = localSupabase();
  const owner = await provision("Pemilik Uji");
  t.after(owner.remove);
  const client = anonymous();
  assert.ifError((await client.auth.signInWithPassword(owner)).error);
  const worker = notificationWorker({
    serviceKey: process.env.TEST_SUPABASE_SERVICE_KEY!, supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    publishableKey: "", appOrigin: "http://127.0.0.1:3100", secureCookies: false,
  });
  const rpc = async <T>(name: string, args?: object) => {
    const { data, error } = await client.rpc(name, args);
    assert.ifError(error);
    return data as T;
  };
  const notice = <T>(operation: string,payload: object = {}) => rpc<T>("notification_owner", { operation,payload });
  const command = <T>(name: string,operation: string,payload: object) => rpc<T>(name, { operation, command_key: randomUUID(), payload });
  const events = (kind: string) => sql(`select count(*) from private.notifications where user_id='${owner.id}' and kind='${kind}'`);
  const preferences = await notice("preferences");
  assert.equal(settings.parse(preferences).detailed,false);
  const configure = (patch: object) => notice("configure",{...settings.parse(preferences),...patch});
  const wallet = await command<{id:string}>("ledger_command","wallet.create",{name:"Kas uji",type:"BANK",
    opening:{amountIdr:"10000000",observedAt:new Date(Date.now()-86400000).toISOString()}});
  const effectiveAt = sql(`select to_char(greatest(now()-interval '1 second',
    date_trunc('day',now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')
    at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`);
  const post = (type:string,amountIdr:string) => command("ledger_command","transaction.create",{
    transaction:{walletId:wallet.id,effectiveAt,type,amountIdr},
  });
  const scanAgain = () => {
    sql(`update private.notification_scans set last_claim=now()-interval '46 seconds' where user_id='${owner.id}'`);
    return scanBudget(worker,owner.id);
  };
  const endpoint = (name:string) => "https://fcm.googleapis.com/fcm/send/"+name;
  const enroll = async (name:string) => {
    const deviceId = randomUUID();
    const {id} = await notice<{id:string}>("subscribe",{endpoint:endpoint(name),deviceId,
      p256dh:createECDH("prime256v1").generateKeys().toString("base64url"),auth:randomBytes(16).toString("base64url")});
    return {id,deviceId};
  };
  const expired = await enroll("fixture-expired");
  const good = await enroll("fixture-good");
  const transient = await enroll("fixture-transient");

  await command("budget_command","create",{cycle:"calendar",limitIdr:"2300000",monthlyThreshold:80,
    categoryThreshold:80,dailyThreshold:100,minimumCashIdr:"0",rollover:false,categories:[]});
  await post("EXPENSE","1839999");
  await scanBudget(worker,owner.id);
  assert.equal(events("MONTHLY_BUDGET_THRESHOLD"),"0");
  await post("EXPENSE","1");
  await scanAgain();
  const warning = (await notice<Notice[]>("list")).find(item=>item.kind==="MONTHLY_BUDGET_THRESHOLD")!;
  assert.ok(warning);
  assert.equal(events("MONTHLY_BUDGET_THRESHOLD"),"1");
  assert.equal(sql(`select detail_idr from private.notifications where id='${warning.id}'`),"1840000");
  await post("EXPENSE","1000");
  await scanAgain();
  assert.equal(events("MONTHLY_BUDGET_THRESHOLD"),"1");

  await command("goal_command","create",{goal:{kind:"wealth",name:"Tujuan uji",measurement:"net_worth",
    targetIdr:"100000000",contributionIdr:"0",milestones:["10000000"],priority:1,walletIds:[]}});
  assert.equal(events("GOAL_MILESTONE_REACHED"),"0");
  await post("INCOME","2000000");
  assert.equal(events("GOAL_MILESTONE_REACHED"),"1");
  const totalsBefore = await rpc("ledger_read",{view_name:"wallets"});
  await post("INCOME","10");
  assert.equal(events("GOAL_MILESTONE_REACHED"),"1");
  const totals = await rpc("ledger_read",{view_name:"wallets"});
  assert.notDeepEqual(totals,totalsBefore);

  const preview = (deviceId:string) => notice<{detailIdr:string|null}>("preview",{id:warning.id,deviceId});
  assert.equal((await preview(good.deviceId)).detailIdr,null);
  await configure({detailed:true});
  assert.equal((await preview(good.deviceId)).detailIdr,"1840000");
  assert.ok((await client.rpc("notification_owner",{operation:"preview",payload:{id:warning.id,deviceId:randomUUID()}})).error);
  assert.equal(sql(`select to_char(private.notification_quiet_end('2026-07-12T20:00:00Z','Asia/Jakarta',1320,420) at time zone 'UTC','YYYY-MM-DD HH24:MI')`),"2026-07-13 00:00");
  assert.equal(sql(`select private.notification_quiet_end('2026-07-12T08:00:00Z','Asia/Jakarta',1320,420) is null`),"t");

  const localMinute = Number(sql(`select (extract(hour from local_now)*60+extract(minute from local_now))::int
    from (select now() at time zone 'Asia/Jakarta' as local_now) clock`));
  await configure({ quietStart:(localMinute+1435)%1440,quietEnd:(localMinute+5)%1440 });
  const quietTick=await dispatch(worker,async()=>{assert.fail("quiet delivery reached transport");});
  assert.ok(quietTick.claimed>0);
  assert.equal(quietTick.failed,0);
  assert.ok(Number(sql(`select count(*) from private.notification_deliveries
    where user_id='${owner.id}' and state='pending' and last_result='quiet' and attempts=0 and next_at>now()`))>0);
  await configure({});

  const calls = new Set<string>();
  const transport: Parameters<typeof dispatch>[1] = async (sub,id) => {
    const key = sub.endpoint+id;
    assert.ok(!calls.has(key),"competing dispatches sent a duplicate attempt");
    calls.add(key);
    return {status:sub.endpoint===endpoint("fixture-expired")?410:sub.endpoint===endpoint("fixture-transient")?503:201};
  };
  const concurrent = await Promise.all([dispatch(worker,transport),dispatch(worker,transport)]);
  assert.ok(concurrent.some(batch=>batch.accepted>0));
  assert.equal(sql(`select active from private.push_subscriptions where id='${expired.id}'`),"f");
  assert.ok(Number(sql(`select count(*) from private.notification_deliveries where subscription_id='${expired.id}' and state='failed' and last_result='expired'`))>0);
  assert.equal(sql(`select active from private.push_subscriptions where id='${good.id}'`),"t");
  for(let retry=0;retry<4;retry++){
    sql(`update private.notification_deliveries set next_at=now()-interval '1 minute' where subscription_id='${transient.id}' and state='pending'`);
    await dispatch(worker,async()=>({status:503}));
  }
  assert.ok(Number(sql(`select count(*) from private.notification_deliveries where subscription_id='${transient.id}' and attempts=5 and last_result='exhausted'`))>0);
  assert.deepEqual(await rpc("ledger_read",{view_name:"wallets"}),totals);

  await notice("read",{id:warning.id});
  assert.ok((await notice<Notice>("item",{id:warning.id})).readAt);
  await notice("unread",{id:warning.id});
  assert.equal((await notice<Notice>("item",{id:warning.id})).readAt,null);
  await notice("archive",{id:warning.id});
  assert.ok((await notice<Notice[]>("list")).every(item=>item.id!==warning.id));
  await notice("unbind_device",{deviceId:good.deviceId});
  const devices = await notice<{id:string}[]>("devices");
  assert.ok(devices.some(device=>device.id===transient.id) && devices.every(device=>device.id!==good.id));

  assert.equal(sql(`select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='private' and c.relrowsecurity and c.relname in
    ('notifications','push_subscriptions','notification_preferences','notification_deliveries','notification_scans')`),"5");
  assert.ok((await anonymous().rpc("notification_owner",{operation:"list"})).error);
  assert.ok((await client.rpc("notification_worker",{operation:"claim"})).error);
  assert.ok((await client.schema("private").from("push_subscriptions").select("*")).error);
  assert.ok((await client.schema("private").from("notifications").select("*")).error);
  const outsider = await provision();
  t.after(outsider.remove);
  const other = anonymous();
  assert.ifError((await other.auth.signInWithPassword(outsider)).error);
  for (const operation of ["list","item","remove"]) {
    assert.ok((await other.rpc("notification_owner",{operation,payload:{id:warning.id}})).error);
  }
});

test("M5 Cron and cleanup statements validate locally without sending network requests", async () => {
  const { readFile } = await import("node:fs/promises");
  const { sql } = localSupabase();
  const script = await readFile("supabase/operations/notification-cron.sql","utf8");
  const job = script.split("$job$")[1];
  assert.ok(job);
  const result = sql(`begin;
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    create extension if not exists supabase_vault;
    ${script}
    ${job}
    select schedule from cron.job where jobname='compound-notifications';
    rollback;`);
  assert.ok(result.split("\n").includes("*/5 * * * *"));
});
