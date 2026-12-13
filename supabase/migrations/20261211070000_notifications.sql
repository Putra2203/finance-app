create table private.notification_preferences (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  push_enabled boolean not null default true,
  categories jsonb not null default '{"transaction":true,"budget":true,"goal":true,"sync":true,"system":true}',
  detailed boolean not null default false,
  quiet_start integer,
  quiet_end integer,
  timezone text not null default 'Asia/Jakarta',
  cooldown_minutes integer not null default 180,
  check ((quiet_start is null)=(quiet_end is null)),
  check (quiet_start between 0 and 1439 and quiet_end between 0 and 1439 and quiet_start<>quiet_end),
  check (cooldown_minutes between 15 and 1440)
);
create table private.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  kind text not null,
  event_key text not null,
  subject_id uuid,
  detail_idr text,
  variant text check(variant in ('salary','bonus')),
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  archived_at timestamptz,
  unique(user_id,event_key),
  unique(user_id,id),
  check(kind in ('TRANSACTION_IMPORTED','TRANSACTION_REVIEW_REQUIRED','DAILY_BUDGET_EXCEEDED',
    'CATEGORY_BUDGET_THRESHOLD','MONTHLY_BUDGET_THRESHOLD','MONTHLY_BUDGET_EXCEEDED','LOW_SPENDABLE_BALANCE',
    'GOAL_MILESTONE_REACHED','GOAL_COMPLETED','EMERGENCY_FUND_COMPLETED','SYNC_FAILED','GMAIL_REAUTHORIZATION_REQUIRED'))
);
create index notification_feed on private.notifications(user_id,created_at desc,id desc) where archived_at is null;
create index notification_unread on private.notifications(user_id) where archived_at is null and read_at is null;
create table private.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  device_id uuid not null,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  active boolean not null default true,
  generation uuid not null default gen_random_uuid(),
  enrolled_at timestamptz not null default clock_timestamp(),
  seen_at timestamptz not null default clock_timestamp(),
  last_accepted_at timestamptz,
  last_result text,
  unique(user_id,id),
  unique(user_id,device_id)
);
create index push_subscriptions_active on private.push_subscriptions(user_id,seen_at) where active;
create table private.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  notification_id uuid not null,
  subscription_id uuid not null,
  generation uuid not null,
  state text not null default 'pending',
  attempts int not null default 0,
  next_at timestamptz not null default clock_timestamp(),
  lease uuid,
  lease_until timestamptz,
  last_result text,
  updated_at timestamptz not null default clock_timestamp(),
  unique(notification_id,subscription_id),
  foreign key(user_id,notification_id) references private.notifications(user_id,id) on delete cascade,
  foreign key(user_id,subscription_id) references private.push_subscriptions(user_id,id) on delete cascade,
  check(state in ('pending','leased','sending','accepted','failed','cancelled','expired'))
);
create index notification_due on private.notification_deliveries(next_at,id) where state in ('pending','leased','sending');
create table private.notification_scans (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  last_claim timestamptz not null,
  claim uuid not null
);

do $$
declare tbl text;
begin
  foreach tbl in array array['notification_preferences','notifications','push_subscriptions','notification_deliveries','notification_scans'] loop
    execute format('alter table private.%I enable row level security',tbl);
    execute format('revoke all on private.%I from public, anon, authenticated, service_role',tbl);
  end loop;
end;
$$;

create function private.notification_category(kind text)
returns text language sql immutable set search_path='' as $$
  select case when kind like 'TRANSACTION_%' then 'transaction'
    when kind like '%BUDGET%' or kind='LOW_SPENDABLE_BALANCE' then 'budget'
    when kind like 'GOAL_%' or kind='EMERGENCY_FUND_COMPLETED' then 'goal'
    when kind in ('SYNC_FAILED','GMAIL_REAUTHORIZATION_REQUIRED') then 'sync' else 'system' end;
$$;
create function private.emit_notification(actor uuid, kind text, identity text, subject uuid default null, rupiah text default null, variant text default null)
returns void language sql set search_path='' as $$
  insert into private.notifications(user_id,kind,event_key,subject_id,detail_idr,variant)
  values(actor,kind,kind||':'||identity,subject,rupiah,variant)
  on conflict(user_id,event_key) do nothing;
$$;

-- The source write and its in-app record share a transaction. Network delivery is independent.
create function private.notify_gmail_source()
returns trigger language plpgsql security definer set search_path='' as $$
declare entry public.transactions; current_source public.transaction_sources; income_variant text;
begin
  select * into current_source from public.transaction_sources t where t.user_id=new.user_id and t.id=new.id;
  if not found then return null; end if;
  new:=current_source;
  if new.kind<>'GMAIL' then return null; end if;
  if new.status='review' then
    perform private.emit_notification(new.user_id,'TRANSACTION_REVIEW_REQUIRED',new.id::text);
  elsif new.status='posted' and new.transaction_id is not null then
    select t.* into entry from public.transactions t
      where t.user_id=new.user_id and t.id=new.transaction_id and t.origin='GMAIL';
    if found then
      if entry.type='INCOME' then
        select case when lower(c.name) in ('gaji','salary') then 'salary' when lower(c.name)='bonus' then 'bonus' end
          into income_variant from public.categories c where c.user_id=entry.user_id and c.id=entry.category_id and c.kind='INCOME';
      end if;
      perform private.emit_notification(new.user_id,'TRANSACTION_IMPORTED',entry.group_id::text,entry.group_id,entry.amount_idr::text,income_variant);
    end if;
  end if;
  return null;
end;
$$;
create constraint trigger notification_gmail_source after insert or update of status on public.transaction_sources
deferrable initially deferred for each row execute function private.notify_gmail_source();

create function private.notify_goal_milestone()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform private.emit_notification(new.user_id,'GOAL_MILESTONE_REACHED',new.goal_id::text||':'||new.amount::text,new.goal_id,new.amount::text);
  return null;
end;
$$;
create trigger notification_goal_milestone after insert on public.goal_milestone_events
for each row execute function private.notify_goal_milestone();

create function private.notify_goal_completion()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.status='completed' and old.status is distinct from 'completed' then
    perform private.emit_notification(new.user_id,case when new.kind='emergency' then 'EMERGENCY_FUND_COMPLETED' else 'GOAL_COMPLETED' end,
      new.id::text,new.id,new.target::text);
  end if;
  return null;
end;
$$;
create trigger notification_goal_completion after update of status on public.financial_goals
for each row execute function private.notify_goal_completion();

create function private.notify_gmail_health()
returns trigger language plpgsql security definer set search_path='' as $$
declare mins integer;
begin
  if new.state='expired' and old.state is distinct from 'expired' then
    perform private.emit_notification(new.user_id,'GMAIL_REAUTHORIZATION_REQUIRED',new.generation::text);
  end if;
  if new.failures>old.failures then
    select p.cooldown_minutes into mins from private.notification_preferences p where p.user_id=new.user_id;
    if not exists(select 1 from private.notifications n where n.user_id=new.user_id and n.kind='SYNC_FAILED'
      and n.created_at>clock_timestamp()-make_interval(mins=>coalesce(mins,180))) then
      perform private.emit_notification(new.user_id,'SYNC_FAILED',new.generation::text||':'||extract(epoch from new.due_at)::text);
    end if;
  end if;
  return null;
end;
$$;
create trigger notification_gmail_health after update of state,failures on private.gmail_connections
for each row execute function private.notify_gmail_health();

create function private.notification_view(n private.notifications)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',n.id,'kind',n.kind,'category',private.notification_category(n.kind),
    'createdAt',n.created_at,'readAt',n.read_at,'variant',n.variant);
$$;

create function public.notification_owner(operation text,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  n private.notifications;
  pref private.notification_preferences;
  subscription private.push_subscriptions;
  device uuid;
  target uuid:=(payload->>'id')::uuid;
  moment timestamptz:=clock_timestamp();
  opt jsonb:=payload->'categories';
  category text:=payload->>'category';
begin
  if operation in ('list','count','item','preferences','devices','preview') then
    if not private.is_active_owner() then raise exception 'forbidden' using errcode='42501'; end if;
  else actor:=private.lock_active_owner();
  end if;
  if operation='count' then
    return jsonb_build_object('unread',(select count(*) from private.notifications t where t.user_id=actor and t.archived_at is null and t.read_at is null));
  elsif operation='list' then
    return coalesce((select jsonb_agg(private.notification_view(t) order by t.created_at desc,t.id desc) from (
      select * from private.notifications r where r.user_id=actor and r.archived_at is null
        and (category is null or private.notification_category(r.kind)=category)
        and (not coalesce((payload->>'unread')::boolean,false) or r.read_at is null)
        and ((payload->>'before') is null or (r.created_at,r.id)<((payload->>'before')::timestamptz,(payload->>'beforeId')::uuid))
      order by r.created_at desc,r.id desc limit 21
    ) t),'[]');
  elsif operation in ('item','preview','read','unread','archive') then
    select * into n from private.notifications t where t.user_id=actor and t.id=target and t.archived_at is null;
    if not found then raise exception 'not_found' using errcode='P0002'; end if;
    if operation='item' then return private.notification_view(n)||jsonb_build_object('subjectId',n.subject_id); end if;
    if operation='preview' then
      select * into pref from private.notification_preferences p where p.user_id=actor;
      device:=(payload->>'deviceId')::uuid;
      if not exists(select 1 from private.push_subscriptions s where s.user_id=actor and s.device_id=device and s.active)
        then raise exception 'not_found' using errcode='P0002'; end if;
      return private.notification_view(n)||jsonb_build_object('detailIdr',case when pref.detailed and pref.push_enabled
        and coalesce((pref.categories->>private.notification_category(n.kind))::boolean,true) then n.detail_idr end,
        'unread',(select count(*) from private.notifications t where t.user_id=actor and t.archived_at is null and t.read_at is null));
    end if;
    update private.notifications set read_at=case when operation='unread' then null when operation='read' then coalesce(read_at,moment) else read_at end,
      archived_at=case when operation='archive' then moment else archived_at end where user_id=actor and id=target;
  elsif operation='read_all' then
    update private.notifications set read_at=moment where user_id=actor and read_at is null and archived_at is null;
  elsif operation='preferences' then
    select * into pref from private.notification_preferences p where p.user_id=actor;
    return jsonb_build_object('enabled',coalesce(pref.push_enabled,true),'categories',coalesce(pref.categories,
      '{"transaction":true,"budget":true,"goal":true,"sync":true,"system":true}'::jsonb),
      'detailed',coalesce(pref.detailed,false),'quietStart',pref.quiet_start,'quietEnd',pref.quiet_end,
      'timezone',coalesce(pref.timezone,'Asia/Jakarta'),'cooldownMinutes',coalesce(pref.cooldown_minutes,180));
  elsif operation='configure' then
    if not exists(select 1 from pg_catalog.pg_timezone_names z where z.name=payload->>'timezone')
      or jsonb_typeof(opt) is distinct from 'object'
      or exists(select 1 from unnest(array['transaction','budget','goal','sync','system']) k where jsonb_typeof(opt->k) is distinct from 'boolean')
      or (select count(*) from jsonb_each(opt))<>5
      or jsonb_typeof(payload->'enabled') is distinct from 'boolean' or jsonb_typeof(payload->'detailed') is distinct from 'boolean'
    then raise exception 'invalid_input' using errcode='22023'; end if;
    insert into private.notification_preferences(user_id,push_enabled,categories,detailed,quiet_start,quiet_end,timezone,cooldown_minutes)
      values(actor,(payload->>'enabled')::boolean,opt,(payload->>'detailed')::boolean,(payload->>'quietStart')::int,
        (payload->>'quietEnd')::int,payload->>'timezone',(payload->>'cooldownMinutes')::int)
      on conflict(user_id) do update set push_enabled=excluded.push_enabled,categories=excluded.categories,detailed=excluded.detailed,
        quiet_start=excluded.quiet_start,quiet_end=excluded.quiet_end,timezone=excluded.timezone,cooldown_minutes=excluded.cooldown_minutes;
    update private.notification_deliveries set next_at=least(next_at,moment)
      where user_id=actor and state='pending' and last_result='quiet';
  elsif operation='devices' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'current',s.device_id=(payload->>'deviceId')::uuid,
      'active',s.active and s.seen_at>moment-interval '30 days','lastSeenAt',s.seen_at,'lastAcceptedAt',s.last_accepted_at)
      order by s.seen_at desc) from private.push_subscriptions s where s.user_id=actor),'[]');
  elsif operation in ('subscribe','reconcile') then
    device:=(payload->>'deviceId')::uuid;
    if device is null or length(payload->>'endpoint') not between 20 and 1500
      or (payload->>'endpoint') !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com)/[^#[:space:]]+$'
      or (payload->>'p256dh') !~ '^[A-Za-z0-9_-]{87}$' or (payload->>'auth') !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid_input' using errcode='22023'; end if;
    select * into subscription from private.push_subscriptions s where s.user_id=actor and s.device_id=device;
    if operation='reconcile' and (subscription.id is null or not subscription.active) then raise exception 'not_found' using errcode='P0002'; end if;
    if exists(select 1 from private.push_subscriptions s where s.endpoint=payload->>'endpoint' and (s.user_id<>actor or s.device_id<>device))
      then raise exception 'subscription_conflict'; end if;
    if subscription.id is null and (select count(*) from private.push_subscriptions s where s.user_id=actor)>=20
      then raise exception 'device_limit'; end if;
    if subscription.id is null then
      insert into private.push_subscriptions(user_id,device_id,endpoint,p256dh,auth_key)
      values(actor,device,payload->>'endpoint',payload->>'p256dh',payload->>'auth') returning * into subscription;
    elsif not subscription.active or subscription.endpoint<>payload->>'endpoint' or subscription.p256dh<>payload->>'p256dh'
      or subscription.auth_key<>payload->>'auth' then
      update private.push_subscriptions set endpoint=payload->>'endpoint',p256dh=payload->>'p256dh',auth_key=payload->>'auth',
        active=true,generation=gen_random_uuid(),enrolled_at=moment,seen_at=moment,last_result=null,last_accepted_at=null
        where id=subscription.id returning * into subscription;
    elsif subscription.seen_at<moment-interval '6 hours' then
      update private.push_subscriptions set seen_at=moment where id=subscription.id;
    end if;
    return jsonb_build_object('id',subscription.id);
  elsif operation in ('remove','unbind_device') then
    device:=(payload->>'deviceId')::uuid;
    if operation='remove' then
      delete from private.push_subscriptions where user_id=actor and id=target;
      if not found then raise exception 'not_found' using errcode='P0002'; end if;
    else
      delete from private.push_subscriptions where user_id=actor and device_id=device;
    end if;
  else raise exception 'invalid_input' using errcode='22023';
  end if;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.notification_owner(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.notification_owner(text,jsonb) to authenticated;

create function private.budget_snapshot_for_owner(actor uuid, requested_on date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  zone text;
  locale text;
  payday smallint;
  default_cap bigint;
  transport_cap bigint;
  local_day date;
  as_on date;
  since_day date;
  cutoff timestamptz;
  start_at timestamptz;
begin
  select s.timezone,s.locale,s.payday,s.living_budget_idr,s.transport_budget_idr into zone,locale,payday,default_cap,transport_cap
    from public.financial_settings s where s.user_id=actor;
  local_day := (statement_timestamp() at time zone zone)::date;
  as_on := coalesce(requested_on,local_day);
  if as_on > local_day or as_on < local_day - 370 then raise exception 'invalid_date' using errcode='22023'; end if;
  cutoff := case when as_on=local_day then statement_timestamp()
    else ((as_on+1)::timestamp at time zone zone)-interval '1 microsecond' end;
  since_day := as_on-405;
  start_at := since_day::timestamp at time zone zone;

  return jsonb_build_object('on',as_on,'today',local_day,'locale',locale,'payday',payday,
    'draftCapIdr',default_cap::text,'draftTransportIdr',transport_cap::text,
    'totals',private.ledger_totals(actor,cutoff,date_trunc('month',as_on::timestamp) at time zone zone),
    'wallets',(select coalesce(jsonb_agg(private.ledger_wallet_view(w,cutoff) order by w.name),'[]')
      from public.wallets w where w.user_id=actor),
    'policies',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',b.id,'effectiveOn',b.effective_on,'cycleSince',b.cycle_since,'cycle',b.cycle,'payday',b.payday,
      'limitIdr',b.limit_idr::text,'rollover',b.rollover,'monthlyThreshold',b.monthly_threshold,
      'categoryThreshold',b.category_threshold,'dailyThreshold',b.daily_threshold,'minimumCashIdr',b.minimum_cash_idr::text,
      'categories',(select coalesce(jsonb_agg(jsonb_build_object('categoryId',c.category_id,'limitIdr',c.limit_idr::text)),'[]')
        from public.budget_categories c where c.user_id=actor and c.budget_id=b.id))
      order by b.effective_on desc),'[]') from public.budgets b where b.user_id=actor and b.effective_on<=as_on),
    'categories',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'archivedAt',c.archived_at) order by c.name),'[]')
      from public.categories c where c.user_id=actor and c.kind='EXPENSE'),
    'reservations',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',r.id,'name',r.name,'dueOn',r.due_on,'createdOn',r.created_on,'cancelledOn',r.cancelled_on,
      'amountIdr',r.amount_idr::text,'budgetIncluded',r.budget_included,'paymentId',r.payment_id,'matchedId',live.id,
      'paymentDay',(live.effective_at at time zone zone)::date,'paymentCategoryId',live.category_id,
      'paymentAmountIdr',live.amount_idr::text,'paymentFromCash',coalesce(live.from_cash,false),
      'paymentLinkedOn',(r.payment_linked_at at time zone zone)::date)
      order by r.due_on,r.id),'[]') from public.budget_reservations r
      left join public.transactions original on original.user_id=actor and original.id=r.payment_id
      left join lateral (
        select t.id,t.effective_at,t.category_id,t.amount_idr,
          w.type not in ('INVESTMENT','LIABILITY') and not w.protected as from_cash
        from public.transactions t join public.wallets w on w.user_id=t.user_id and w.id=t.wallet_id
        where t.user_id=actor and t.group_id=r.payment_group_id and t.type='EXPENSE' and t.reverses_id is null
          and t.wallet_id=original.wallet_id and t.category_id is not distinct from original.category_id
          and t.effective_at<=cutoff and r.payment_linked_at<=cutoff
          and not exists(select 1 from public.transactions u where u.user_id=actor and u.reverses_id=t.id and u.effective_at<=cutoff)
        limit 1
      ) live on true
      where r.user_id=actor and r.created_on<=as_on and (r.cancelled_on is null or r.cancelled_on>=since_day)),
    'days',(select coalesce(jsonb_agg(jsonb_build_object(
      'day',d.day,'categoryId',d.category_id,'incomeIdr',d.income::text,'expenseIdr',d.expense::text,
      'cashExpenseIdr',d.cash_expense::text,'cashFlowIdr',d.cash_flow::text) order by d.day),'[]')
      from (select (t.effective_at at time zone zone)::date as day,t.category_id,
        coalesce(-sum(e.amount_idr) filter(where a.kind='INCOME'),0) income,
        coalesce(sum(e.amount_idr) filter(where a.kind='EXPENSE'),0) expense,
        coalesce(sum(e.amount_idr) filter(where a.kind='EXPENSE' and w.type not in ('LIABILITY','INVESTMENT') and not w.protected),0) cash_expense,
        coalesce(-sum(e.amount_idr) filter(where w.type<>'LIABILITY'),0) cash_flow
        from public.transactions t join public.ledger_entries e on e.user_id=t.user_id and e.transaction_id=t.id
        join public.ledger_accounts a on a.user_id=e.user_id and a.id=e.account_id
        join public.wallets w on w.user_id=t.user_id and w.id=t.wallet_id
        where t.user_id=actor and t.effective_at between start_at and cutoff and a.kind in ('INCOME','EXPENSE')
        group by 1,2) d),
    'recent',(select coalesce(jsonb_agg(private.ledger_transaction_view(x.posting) order by x.effective_at desc,x.id desc),'[]')
      from (select t as posting,t.id,t.effective_at from public.transactions t where t.user_id=actor and t.effective_at<=cutoff
        order by t.effective_at desc,t.id desc limit 8) x),
    'netWorthHistory',(select coalesce(jsonb_agg(jsonb_build_object('day',m.day,'netWorthIdr',
      private.ledger_totals(actor,m.bound,m.bound)->>'netWorthIdr') order by m.day),'[]')
      from (select month_start::date as day,least(cutoff, ((month_start+interval '1 month') at time zone zone)-interval '1 microsecond') bound
        from generate_series(date_trunc('month',as_on::timestamp)-interval '5 months',date_trunc('month',as_on::timestamp),interval '1 month') as months(month_start)) m
      where exists(select 1 from public.transactions t where t.user_id=actor and t.effective_at<=m.bound))
  );
end;
$$;


create or replace function public.budget_snapshot(requested_on date default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_active_owner() then raise exception 'owner_required' using errcode='42501'; end if;
  return private.budget_snapshot_for_owner(auth.uid(),requested_on);
end;
$$;

-- Quiet time uses the configured IANA timezone, including its DST and midnight boundaries.
create function private.notification_quiet_end(moment timestamptz, zone text, starts int, ends int)
returns timestamptz language sql stable set search_path='' as $$
  with here as (select moment at time zone zone as local_at),
  minute as (select local_at, extract(hour from local_at)::int*60+extract(minute from local_at)::int as total from here)
  select case
    when starts<ends and total>=starts and total<ends then (local_at::date+make_interval(mins=>ends)) at time zone zone
    when starts>ends and total>=starts then ((local_at::date+1)+make_interval(mins=>ends)) at time zone zone
    when starts>ends and total<ends then (local_at::date+make_interval(mins=>ends)) at time zone zone
    else null end from minute;
$$;

create function public.notification_worker(operation text,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=(payload->>'ownerId')::uuid;
  now_at timestamptz:=clock_timestamp();
  scan_id uuid;
  item jsonb;
  delivery_row private.notification_deliveries;
  notice_row private.notifications;
  device_row private.push_subscriptions;
  prefs private.notification_preferences;
  quiet_end timestamptz;
  outcome text:=payload->>'outcome';
  claim_result jsonb;
begin
  if operation='scan' then
    if actor is null then select user_id into actor from public.profiles where state='active' limit 1; end if;
    if actor is null or not exists(select 1 from public.profiles where user_id=actor and state='active') then return null; end if;
    insert into private.notification_scans(user_id,last_claim,claim) values(actor,now_at,gen_random_uuid())
      on conflict(user_id) do update set last_claim=excluded.last_claim,claim=excluded.claim
        where notification_scans.last_claim<=now_at-interval '45 seconds'
      returning claim into scan_id;
    if not found then return null; end if;
    return jsonb_build_object('ownerId',actor,'claim',scan_id,'snapshot',private.budget_snapshot_for_owner(actor,null));
  elsif operation='record_budget' then
    if not exists(select 1 from private.notification_scans x join public.profiles a on a.user_id=x.user_id and a.state='active'
      where x.user_id=actor and x.claim=(payload->>'claim')::uuid and x.last_claim>now_at-interval '45 seconds')
      then return '{}'::jsonb; end if;
    for item in select value from jsonb_array_elements(payload->'signals') limit 128 loop
      if private.notification_category(item->>'kind') <> 'budget' or (item->>'key') !~ '^[a-zA-Z0-9:_-]{1,160}$' then continue; end if;
      perform private.emit_notification(actor,item->>'kind',item->>'key',null,item->>'detailIdr');
    end loop;
    return '{}'::jsonb;
  elsif operation='claim' then
    update private.push_subscriptions set active=false,last_result='stale' where active and seen_at<now_at-interval '30 days';
    update private.notification_deliveries x set state=case when n.created_at<=now_at-interval '12 hours' then 'expired' else 'cancelled' end,
      updated_at=now_at,last_result='ineligible'
      from private.notifications n,private.push_subscriptions s
      where n.id=x.notification_id and s.id=x.subscription_id and x.state in ('pending','leased','sending')
        and (not s.active or x.generation<>s.generation or n.archived_at is not null or n.created_at<=now_at-interval '12 hours'
        );
    insert into private.notification_deliveries(user_id,notification_id,subscription_id,generation,next_at,updated_at)
      select n.user_id,n.id,s.id,s.generation,now_at,now_at
      from private.notifications n join private.push_subscriptions s on s.user_id=n.user_id
      join public.profiles a on a.user_id=n.user_id and a.state='active'
      left join private.notification_preferences p on p.user_id=n.user_id
      where n.archived_at is null and n.read_at is null and s.active
        and n.created_at>=s.enrolled_at and n.created_at>now_at-interval '12 hours'
        and coalesce(p.push_enabled,true) and coalesce((p.categories->>private.notification_category(n.kind))::boolean,true)
        and not exists(select 1 from private.notification_deliveries x where x.notification_id=n.id and x.subscription_id=s.id)
      order by n.created_at,n.id limit 64
      on conflict(notification_id,subscription_id) do nothing;
    with due as (
      select x.id from private.notification_deliveries x
      where x.next_at<=now_at and (x.state='pending' or (x.state in ('leased','sending') and x.lease_until<=now_at))
      order by x.next_at,x.id for update skip locked limit 8
    ), leased as (
      update private.notification_deliveries x set state='leased',lease=gen_random_uuid(),lease_until=now_at+interval '45 seconds',
        updated_at=now_at from due where x.id=due.id returning x.id,x.lease
    ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'lease',lease)),'[]') into claim_result from leased;
    return claim_result;
  elsif operation in ('prepare','finish') then
    select * into delivery_row from private.notification_deliveries x where x.id=(payload->>'id')::uuid
      and x.lease=(payload->>'lease')::uuid and x.state=case when operation='prepare' then 'leased' else 'sending' end and x.lease_until>now_at for update;
    if not found then return null; end if;
    select * into device_row from private.push_subscriptions x where x.id=delivery_row.subscription_id;
    select * into notice_row from private.notifications x where x.id=delivery_row.notification_id;
    if operation='prepare' then
      select * into prefs from private.notification_preferences x where x.user_id=delivery_row.user_id;
      if not exists(select 1 from public.profiles where user_id=delivery_row.user_id and state='active') or not device_row.active
        or device_row.generation<>delivery_row.generation or notice_row.archived_at is not null or notice_row.read_at is not null
        or not coalesce(prefs.push_enabled,true) or not coalesce((prefs.categories->>private.notification_category(notice_row.kind))::boolean,true)
      then
        update private.notification_deliveries set state='cancelled',last_result='ineligible',updated_at=now_at where id=delivery_row.id;
        return null;
      end if;
      quiet_end:=private.notification_quiet_end(now_at,prefs.timezone,prefs.quiet_start,prefs.quiet_end);
      if quiet_end is not null then
        update private.notification_deliveries set state='pending',next_at=greatest(quiet_end,now_at+interval '1 minute'),
          lease=null,lease_until=null,last_result='quiet',updated_at=now_at where id=delivery_row.id;
        return null;
      end if;
      if delivery_row.attempts>=5 then
        update private.notification_deliveries set state='failed',last_result='exhausted',updated_at=now_at where id=delivery_row.id;
        return null;
      end if;
      update private.notification_deliveries set state='sending',attempts=attempts+1,updated_at=now_at where id=delivery_row.id
        returning * into delivery_row;
      return jsonb_build_object('notificationId',notice_row.id,'kind',notice_row.kind,'endpoint',device_row.endpoint,
        'p256dh',device_row.p256dh,'auth',device_row.auth_key,'attempts',delivery_row.attempts);
    end if;
    if outcome is null or outcome not in ('accepted','retry','expired','rejected') then raise exception 'invalid_input' using errcode='22023'; end if;
    update private.notification_deliveries set state=case
        when outcome='accepted' then 'accepted' when outcome='retry' and delivery_row.attempts<5 then 'pending' else 'failed' end,
      next_at=now_at+make_interval(secs=>greatest(60,least(3600,coalesce((payload->>'retrySeconds')::int,60)))),
      last_result=case when outcome='retry' and delivery_row.attempts>=5 then 'exhausted' else outcome end,updated_at=now_at,lease=null,lease_until=null
      where id=delivery_row.id;
    update private.push_subscriptions set active=case when outcome='expired' then false else active end,
      last_result=outcome,last_accepted_at=case when outcome='accepted' then now_at else last_accepted_at end
      where id=device_row.id and generation=delivery_row.generation;
    return '{}'::jsonb;
  else raise exception 'invalid_input' using errcode='22023';
  end if;
end;
$$;
revoke all on function public.notification_worker(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.notification_worker(text,jsonb) to service_role;
