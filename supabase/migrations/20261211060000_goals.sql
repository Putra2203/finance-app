create table public.financial_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  name text not null check(length(trim(name)) between 1 and 80),
  description text not null check(length(description)<=300),
  measurement text not null check(measurement in ('funded','net_worth','savings','liquid')),
  kind text not null check(kind in ('emergency','wealth','savings','purchase','custom')),
  target bigint not null check(target>0),
  contribution bigint not null check(contribution>=0),
  priority int not null check(priority between 1 and 5),
  target_date date,
  essential bigint check(essential>=0),
  coverage int check(coverage between 1 and 60),
  formula boolean not null default false,
  include_emergency boolean not null default true,
  "primary" boolean not null default false,
  milestones bigint[] not null default '{}',
  dedicated_wallet uuid,
  status text not null default 'active' check(status in ('active','paused','completed','archived')),
  created_at timestamptz not null default clock_timestamp(),
  archived_at timestamptz,
  completed_at timestamptz,
  unique(user_id,id),
  foreign key(user_id,dedicated_wallet) references public.wallets(user_id,id) on delete cascade,
  check(kind<>'emergency' or measurement='funded'),
  check(kind<>'wealth' or measurement<>'funded'),
  check(measurement='funded' or dedicated_wallet is null),
  check(not "primary" or measurement<>'funded'),
  check(not formula or (kind='emergency' and essential>0 and coverage is not null))
);
create unique index one_primary_goal on public.financial_goals(user_id) where "primary" and archived_at is null;
create unique index one_emergency_goal on public.financial_goals(user_id) where kind='emergency' and archived_at is null;
create unique index one_funded_wallet_goal on public.financial_goals(user_id,dedicated_wallet) where archived_at is null;

create table public.goal_wallets (
  user_id uuid not null,
  goal_id uuid not null,
  wallet_id uuid not null,
  primary key(user_id,goal_id,wallet_id),
  foreign key(user_id,goal_id) references public.financial_goals(user_id,id) on delete cascade,
  foreign key(user_id,wallet_id) references public.wallets(user_id,id) on delete cascade
);

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  goal_id uuid not null,
  wallet_id uuid not null,
  source_wallet_id uuid,
  posting_group uuid,
  amount bigint not null check(amount<>0),
  created_at timestamptz not null default clock_timestamp(),
  foreign key(user_id,goal_id) references public.financial_goals(user_id,id) on delete cascade,
  foreign key(user_id,wallet_id) references public.wallets(user_id,id) on delete cascade,
  foreign key(user_id,source_wallet_id) references public.wallets(user_id,id) on delete cascade,
  foreign key(user_id,posting_group) references public.transactions(user_id,id) on delete cascade,
  unique(user_id,posting_group),
  check((source_wallet_id is null) = (posting_group is null))
);
create index goal_contribution_wallet on public.goal_contributions(user_id,wallet_id,created_at);
create index goal_contribution_history on public.goal_contributions(user_id,goal_id,created_at desc,id desc);

create table public.goal_projection_settings (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  assumptions jsonb not null
);
create table public.goal_milestone_events (
  user_id uuid not null,
  goal_id uuid not null,
  amount bigint not null,
  first_reached_at timestamptz not null default clock_timestamp(),
  primary key(user_id,goal_id,amount),
  foreign key(user_id,goal_id) references public.financial_goals(user_id,id) on delete cascade
);

do $$
declare tbl text;
begin
  foreach tbl in array array['financial_goals','goal_wallets','goal_contributions','goal_projection_settings','goal_milestone_events'] loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role',tbl);
    execute format('create policy owner_read on public.%I for select to authenticated using (user_id=(select auth.uid()) and (select private.is_active_owner()))',tbl);
  end loop;
end;
$$;

-- A correction follows its canonical posting group only while the original transfer endpoints still match.
create function private.goal_event_amount(c public.goal_contributions, cutoff timestamptz)
returns numeric language sql stable set search_path='' as $$
  select case when c.posting_group is null then c.amount else coalesce((
    select t.amount_idr from public.transactions t where t.user_id=c.user_id and t.group_id=c.posting_group
      and t.type='TRANSFER' and t.wallet_id=c.source_wallet_id and t.to_wallet_id=c.wallet_id
      and t.reverses_id is null and t.effective_at<=cutoff and t.recorded_at<=cutoff
      and not exists(select 1 from public.transactions r where r.user_id=t.user_id and r.reverses_id=t.id
        and r.effective_at<=cutoff and r.recorded_at<=cutoff)
  ),0) end::numeric;
$$;

create function private.goal_claims(actor uuid, cutoff timestamptz)
returns table(goal_id uuid,wallet_id uuid,claimed numeric,funded numeric)
language sql stable set search_path='' as $$
  with events as (
    select c.goal_id,c.wallet_id,g.created_at as goal_created,
      sum(private.goal_event_amount(c,cutoff)) over (
        partition by c.goal_id,c.wallet_id order by c.created_at,c.id rows unbounded preceding
      ) as running,
      row_number() over (partition by c.goal_id,c.wallet_id order by c.created_at desc,c.id desc) as last_event
    from public.goal_contributions c join public.financial_goals g on (g.user_id,g.id)=(c.user_id,c.goal_id)
    where c.user_id=actor and c.created_at<=cutoff and (g.archived_at is null or g.archived_at>cutoff)
  ), claims as (
    select goal_id,wallet_id,goal_created as created_at,
      max(running) filter(where last_event=1)-least(0,min(running)) as asked
    from events group by goal_id,wallet_id,goal_created
  ), ordered as (
    select *,coalesce(sum(asked) over(partition by wallet_id order by created_at,goal_id rows between unbounded preceding and 1 preceding),0) as prior
    from claims
  )
  select o.goal_id,o.wallet_id,o.asked,least(o.asked,greatest(0,private.wallet_balance(actor,w.account_id,w.type,cutoff)-o.prior))
    from ordered o join public.wallets w on w.user_id=actor and w.id=o.wallet_id;
$$;

create function private.goal_wallet_totals(actor uuid,cutoff timestamptz)
returns table(wallet_id uuid,kind public.wallet_type,balance numeric,allocated numeric,claimed numeric,protected_amount numeric,spendable numeric)
language sql stable set search_path='' as $$
  with amounts as (
    select w.id,w.type,w.protected,private.wallet_balance(actor,w.account_id,w.type,cutoff) as b,
      coalesce(c.allocated,0) as allocated,coalesce(c.claimed,0) as claimed
    from public.wallets w left join (
      select x.wallet_id,sum(x.funded) as allocated,sum(x.claimed) as claimed from private.goal_claims(actor,cutoff) x group by x.wallet_id
    ) c on c.wallet_id=w.id where w.user_id=actor
  )
  select id,type,b,allocated,claimed,case when protected then b
    when type not in ('LIABILITY','INVESTMENT') then allocated else 0 end,
    case when not protected and type not in ('LIABILITY','INVESTMENT') then b-allocated else 0 end
  from amounts;
$$;

create or replace function private.ledger_wallet_view(w public.wallets, cutoff timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',w.id,'name',w.name,'type',w.type,'protected',w.protected,
    'openedAt',w.opened_at,'archivedAt',w.archived_at,'allocatedIdr',g.allocated::text,'allocatableIdr',greatest(0,g.balance-g.claimed)::text,
    'protectedIdr',g.protected_amount::text,'spendableIdr',g.spendable::text,'balanceIdr',private.wallet_balance(w.user_id,w.account_id,w.type,cutoff)::text)
  from private.goal_wallet_totals(w.user_id,cutoff) g where g.wallet_id=w.id;
$$;

create or replace function private.ledger_totals(actor uuid, cutoff timestamptz, flow_start timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  with balances as (
    select coalesce(sum(balance) filter(where kind <> 'LIABILITY'),0) as assets,
      coalesce(sum(balance) filter(where kind = 'LIABILITY'),0) as liabilities,
      coalesce(sum(protected_amount),0) as protected,
      coalesce(sum(spendable),0) as spendable
    from private.goal_wallet_totals(actor,cutoff)
  ), flows as (
    select coalesce(-sum(e.amount_idr) filter(where a.kind = 'INCOME'),0) as income,
      coalesce(sum(e.amount_idr) filter(where a.kind = 'EXPENSE'),0) as expenses,
      coalesce(-sum(e.amount_idr) filter(where a.kind in ('INCOME','EXPENSE') and w.type <> 'LIABILITY'),0) as cash_flow
    from public.transactions t
      join public.wallets w on w.user_id = t.user_id and w.id = t.wallet_id
      join public.ledger_entries e on e.user_id = t.user_id and e.transaction_id = t.id
      join public.ledger_accounts a on a.user_id = e.user_id and a.id = e.account_id
    where t.user_id = actor and t.effective_at <= cutoff and (flow_start is null or t.effective_at >= flow_start)
  )
  select jsonb_build_object('assetsIdr',assets::text,'liabilitiesIdr',liabilities::text,
    'netWorthIdr',(assets-liabilities)::text,'incomeIdr',income::text,'expensesIdr',expenses::text,
    'netCashFlowIdr',cash_flow::text,'protectedIdr',protected::text,'spendableIdr',spendable::text)
  from balances cross join flows;
$$;


create function private.goal_progress(g public.financial_goals, cutoff timestamptz)
returns numeric language sql stable set search_path='' as $$
  with reserves as (
    select c.wallet_id,sum(c.funded) as amount
    from private.goal_claims(g.user_id,cutoff) c
    join public.financial_goals e on e.user_id=g.user_id and e.id=c.goal_id and e.kind='emergency' group by c.wallet_id
  )
  select case when g.measurement='funded' then coalesce((
    select sum(c.funded) from private.goal_claims(g.user_id,cutoff) c where c.goal_id=g.id),0)
  else coalesce((
    select sum(case when w.kind='LIABILITY' then -w.balance
        when g.measurement='savings' and not exists (
          select 1 from public.wallets s where s.user_id=g.user_id and s.id=w.wallet_id and (s.type='SAVINGS' or s.protected)
        ) and not exists (
          select 1 from public.goal_wallets l where l.user_id=g.user_id and l.goal_id=g.id and l.wallet_id=w.wallet_id
        ) then w.allocated else w.balance end
      - case when g.include_emergency then 0 else coalesce(r.amount,0) end)
    from private.goal_wallet_totals(g.user_id,cutoff) w left join reserves r on r.wallet_id=w.wallet_id
    where (w.kind='LIABILITY' and g.measurement='net_worth') or (
      w.kind<>'LIABILITY' and (g.measurement='net_worth' or w.kind<>'INVESTMENT')
    )
  ),0) end;
$$;

create function private.record_goal_milestones(actor uuid)
returns void language sql set search_path='' as $$
  insert into public.goal_milestone_events(user_id,goal_id,amount)
  select actor,g.id,m.amount from public.financial_goals g
  cross join lateral unnest(g.milestones) m(amount)
  where g.user_id=actor and g.status in ('active','completed')
    and private.goal_progress(g,clock_timestamp())>=m.amount
  on conflict do nothing;
$$;

create function private.goal_ledger_checkpoint()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform private.record_goal_milestones(new.user_id);
  return null;
end;
$$;
create constraint trigger goal_ledger_checkpoint after insert on public.transactions
deferrable initially deferred for each row execute function private.goal_ledger_checkpoint();
create constraint trigger goal_protection_checkpoint after update of protected on public.wallets
deferrable initially deferred for each row execute function private.goal_ledger_checkpoint();

create function private.goal_wallet_guard()
returns trigger language plpgsql set search_path='' as $$
begin
  if (new.archived_at is not null or not new.protected) and exists(
    select 1 from public.financial_goals g where g.user_id=new.user_id and g.dedicated_wallet=new.id and g.archived_at is null
  ) then raise exception 'goal_wallet_protected'; end if;
  if new.archived_at is not null and exists(
    select 1 from private.goal_claims(new.user_id,clock_timestamp()) c where c.wallet_id=new.id and c.claimed>0
  ) then raise exception 'goal_wallet_protected'; end if;
  return new;
end;
$$;
create trigger goal_wallet_guard before update of archived_at,protected on public.wallets
for each row execute function private.goal_wallet_guard();

create function public.goal_command(operation text, command_key text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=private.lock_active_owner();
  target_goal uuid:=(payload->>'id')::uuid;
  prior public.command_keys;
  fingerprint bytea:=sha256(convert_to(payload::text,'UTF8'));
  g public.financial_goals;
  draft jsonb:=payload->'goal';
  w public.wallets;
  src public.wallets;
  wallet_id uuid;
  eligible uuid[];
  dedicated uuid;
  milestones bigint[];
  target_amount bigint;
  essential_amount bigint;
  amount bigint;
  available numeric;
  tx jsonb;
  result jsonb;
  cutoff timestamptz;
  zone text;
  month_value text;
begin
  if command_key is null or command_key !~ '^[a-zA-Z0-9._-]{1,128}$' or jsonb_typeof(payload) is distinct from 'object'
  then raise exception 'invalid_input' using errcode='22023'; end if;
  select * into prior from public.command_keys k where k.user_id=actor and k.operation='goal.'||goal_command.operation and k.key=command_key;
  if found then
    if fingerprint<>prior.request_hash then raise exception 'idempotency_conflict'; end if;
    return prior.result;
  end if;
  cutoff:=clock_timestamp();
  if operation in ('edit','allocate','release','contribute','pause','resume','archive','complete') then
    select * into g from public.financial_goals t where t.user_id=actor and t.id=target_goal;
    if not found then raise exception 'not_found' using errcode='P0002'; end if;
    if g.status='archived' then raise exception 'goal_inactive'; end if;
  end if;

  if operation in ('create','edit') then
    if jsonb_typeof(draft) is distinct from 'object' then raise exception 'invalid_input' using errcode='22023'; end if;
    target_amount:=private.ledger_idr(draft->'targetIdr');
    essential_amount:=case when draft ? 'essentialIdr' then private.ledger_idr(draft->'essentialIdr',true) end;
    if (draft->>'formula')::boolean then
      target_amount:=essential_amount * (draft->>'coverageMonths')::int;
    end if;
    dedicated:=(draft->>'dedicatedWalletId')::uuid;
    select coalesce(array_agg(distinct value::uuid),'{}') into eligible from jsonb_array_elements_text(coalesce(draft->'walletIds','[]'));
    select coalesce(array_agg(distinct private.ledger_idr(value) order by private.ledger_idr(value)),'{}') into milestones
      from jsonb_array_elements(coalesce(draft->'milestones','[]'));
    if cardinality(eligible)>30 or cardinality(milestones)>20 or exists(select 1 from unnest(milestones) m where m>target_amount)
      then raise exception 'invalid_input' using errcode='22023'; end if;
    foreach wallet_id in array eligible loop
      w:=private.ledger_wallet(actor,wallet_id);
      if w.type in ('INVESTMENT','LIABILITY') then raise exception 'goal_wallet_ineligible'; end if;
    end loop;
    if dedicated is not null then
      w:=private.ledger_wallet(actor,dedicated);
      if not w.protected or w.type in ('INVESTMENT','LIABILITY') or (cardinality(eligible)>0 and not dedicated=any(eligible))
        then raise exception 'goal_wallet_ineligible'; end if;
    end if;
    if operation='edit' and (g.kind is distinct from draft->>'kind' or g.measurement is distinct from draft->>'measurement'
      or g.dedicated_wallet is distinct from dedicated or exists (
        select 1 from private.goal_claims(actor,cutoff) c where c.goal_id=g.id and c.claimed>0
          and cardinality(eligible)>0 and not c.wallet_id=any(eligible)
    )) then raise exception 'goal_has_funding'; end if;
    if coalesce((draft->>'primary')::boolean,false) then
      update public.financial_goals set "primary"=false where user_id=actor and "primary" and archived_at is null;
    end if;
    insert into public.financial_goals(id,user_id,name,description,kind,measurement,target,contribution,priority,target_date,essential,coverage,
      formula,include_emergency,"primary",milestones,dedicated_wallet)
    values(coalesce(g.id,gen_random_uuid()),actor,btrim(draft->>'name'),coalesce(draft->>'description',''),draft->>'kind',draft->>'measurement',
      target_amount,private.ledger_idr(draft->'contributionIdr',true),(draft->>'priority')::int,(draft->>'targetDate')::date,
      essential_amount,(draft->>'coverageMonths')::int,coalesce((draft->>'formula')::boolean,false),
      coalesce((draft->>'includeEmergency')::boolean,true),coalesce((draft->>'primary')::boolean,false),milestones,dedicated)
    on conflict(id) do update set name=excluded.name,description=excluded.description,target=excluded.target,contribution=excluded.contribution,
      priority=excluded.priority,target_date=excluded.target_date,essential=excluded.essential,coverage=excluded.coverage,formula=excluded.formula,
      include_emergency=excluded.include_emergency,"primary"=excluded."primary",milestones=excluded.milestones
      returning id into target_goal;
    delete from public.goal_wallets l where l.user_id=actor and l.goal_id=target_goal;
    insert into public.goal_wallets(user_id,goal_id,wallet_id) select actor,target_goal,selected from unnest(eligible) selected;
  elsif operation in ('allocate','release','contribute') then
    if g.measurement<>'funded' or (operation<>'release' and g.status<>'active') then raise exception 'goal_inactive'; end if;
    amount:=private.ledger_idr(payload->'amountIdr');
    wallet_id:=(payload->>'walletId')::uuid;
    if operation='contribute' then
      if g.dedicated_wallet is null then raise exception 'goal_wallet_ineligible'; end if;
      src:=private.ledger_wallet(actor,wallet_id);
      w:=private.ledger_wallet(actor,g.dedicated_wallet);
      if src.type in ('LIABILITY','INVESTMENT') or src.id=w.id then raise exception 'goal_wallet_ineligible'; end if;
      select v.balance-v.claimed into available from private.goal_wallet_totals(actor,cutoff) v where v.wallet_id=src.id;
      if available<amount then raise exception 'goal_insufficient'; end if;
      tx:=private.execute_ledger_command(actor,'transaction.create',jsonb_build_object('transaction',
        jsonb_build_object('type','TRANSFER','walletId',src.id,'toWalletId',w.id,'amountIdr',amount::text,
          'effectiveAt',to_char(statement_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'description','Kontribusi tujuan')));
    else
      w:=private.ledger_wallet(actor,wallet_id);
      if w.type in ('INVESTMENT','LIABILITY') then raise exception 'goal_wallet_ineligible'; end if;
      if operation='allocate' then
        if exists(select 1 from public.goal_wallets l where l.user_id=actor and l.goal_id=g.id)
          and not exists(select 1 from public.goal_wallets l where l.user_id=actor and l.goal_id=g.id and l.wallet_id=w.id)
          then raise exception 'goal_wallet_ineligible'; end if;
        select v.balance-v.claimed into available from private.goal_wallet_totals(actor,cutoff) v where v.wallet_id=w.id;
      else
        select c.claimed into available from private.goal_claims(actor,cutoff) c where c.goal_id=g.id and c.wallet_id=w.id;
      end if;
      if coalesce(available,0)<amount then raise exception 'goal_insufficient'; end if;
    end if;
    insert into public.goal_contributions(user_id,goal_id,wallet_id,source_wallet_id,posting_group,amount)
      values(actor,g.id,w.id,src.id,(tx->>'id')::uuid,case when operation='release' then -amount else amount end);
  elsif operation='complete' then
    if private.goal_progress(g,cutoff)<g.target then raise exception 'goal_target_pending'; end if;
    update public.financial_goals set status='completed',completed_at=coalesce(completed_at,cutoff) where id=g.id;
  elsif operation='archive' then
    update public.financial_goals set status='archived',archived_at=cutoff where id=g.id;
  elsif operation in ('pause','resume') then
    if (operation='pause' and g.status<>'active') or (operation='resume' and g.status not in ('paused','completed'))
      then raise exception 'goal_inactive'; end if;
    update public.financial_goals set status=case when operation='pause' then 'paused' else 'active' end,
      completed_at=case when operation='resume' then null else completed_at end where id=g.id;
  elsif operation='projection' then
    if jsonb_typeof(payload->'bonusMonths') is distinct from 'array'
      or jsonb_array_length(payload->'bonusMonths')>12 then raise exception 'invalid_input' using errcode='22023'; end if;
    for month_value in select value from jsonb_array_elements_text(payload->'bonusMonths') loop
      if month_value is null or month_value !~ '^(1[0-2]|[1-9])$' then raise exception 'invalid_input' using errcode='22023'; end if;
    end loop;
    if coalesce(payload->>'bonusFrequency','') !~ '^(1[0-2]|[0-9])$' or payload->>'mode' is null
      or payload->>'mode' not in ('conservative','expected','custom') then raise exception 'invalid_input' using errcode='22023'; end if;
    insert into public.goal_projection_settings(user_id,assumptions) values(actor,jsonb_build_object(
      'mode',payload->>'mode','salaryIdr',private.ledger_idr(payload->'salaryIdr',true)::text,
      'livingIdr',private.ledger_idr(payload->'livingIdr',true)::text,'extraExpensesIdr',private.ledger_idr(payload->'extraExpensesIdr',true)::text,
      'extraIncomeIdr',private.ledger_idr(payload->'extraIncomeIdr',true)::text,'bonusIdr',private.ledger_idr(payload->'bonusIdr',true)::text,
      'plannedIdr',case when payload ? 'plannedIdr' then private.ledger_idr(payload->'plannedIdr',true)::text end,
      'bonusFrequency',(payload->>'bonusFrequency')::int,'bonusMonths',payload->'bonusMonths'))
      on conflict(user_id) do update set assumptions=excluded.assumptions;
  else raise exception 'invalid_input' using errcode='22023';
  end if;
  perform private.record_goal_milestones(actor);
  result:=jsonb_build_object('id',target_goal,'transactionId',tx->>'id');
  insert into public.command_keys(user_id,operation,key,request_hash,result) values(actor,'goal.'||operation,command_key,fingerprint,result);
  insert into public.audit_logs(user_id,action) values(actor,'goal.'||operation);
  return result;
end;
$$;

create function public.wealth_snapshot(requested_on date default null, goal_detail uuid default null, before_at timestamptz default null, before_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  budget jsonb:=public.budget_snapshot(requested_on);
  zone text;
  as_on date:=(budget->>'on')::date;
  cutoff timestamptz;
begin
  select timezone into zone from public.financial_settings where user_id=actor;
  cutoff:=case when budget->>'on'=budget->>'today' then statement_timestamp()
    else ((as_on+1)::timestamp at time zone zone)-interval '1 microsecond' end;
  if goal_detail is not null and not exists(select 1 from public.financial_goals g where g.user_id=actor and g.id=goal_detail)
    then raise exception 'not_found' using errcode='P0002'; end if;
  return jsonb_build_object('budget',budget,
    'cash',(select jsonb_build_object(
      'liquidIdr',coalesce(sum(w.balance),0)::text,'allocatedIdr',coalesce(sum(w.allocated),0)::text,
      'unallocatedIdr',coalesce(sum(w.balance-w.allocated),0)::text,
      'generalProtectedIdr',coalesce(sum(w.protected_amount-w.allocated),0)::text)
      from private.goal_wallet_totals(actor,cutoff) w where w.kind not in ('LIABILITY','INVESTMENT')),
    'goals',coalesce((select jsonb_agg(jsonb_build_object(
      'id',g.id,'name',g.name,'description',g.description,'kind',g.kind,'measurement',g.measurement,
      'targetIdr',g.target::text,'contributionIdr',g.contribution::text,
      'progressIdr',private.goal_progress(g,coalesce(least(cutoff,g.archived_at-interval '1 microsecond'),cutoff))::text,
      'priority',g.priority,'status',g.status,'targetDate',g.target_date,'createdAt',g.created_at,'completedAt',g.completed_at,
      'essentialIdr',g.essential::text,'coverageMonths',g.coverage,'formula',g.formula,'primary',g."primary",'includeEmergency',g.include_emergency,
      'dedicatedWalletId',g.dedicated_wallet,'walletIds',coalesce((select jsonb_agg(l.wallet_id order by l.wallet_id)
        from public.goal_wallets l where l.user_id=actor and l.goal_id=g.id),'[]'),
      'milestones',to_jsonb(g.milestones::text[]),'reached',coalesce((select jsonb_object_agg(e.amount::text,e.first_reached_at)
        from public.goal_milestone_events e where e.user_id=actor and e.goal_id=g.id and e.first_reached_at<=cutoff),'{}'),
      'claims',coalesce((select jsonb_agg(jsonb_build_object('walletId',c.wallet_id,'claimedIdr',c.claimed::text,'fundedIdr',c.funded::text))
        from private.goal_claims(actor,cutoff) c where c.goal_id=g.id and c.claimed>0),'[]'))
      order by g.priority,g.created_at)
      from public.financial_goals g where g.user_id=actor and g.created_at<=cutoff and (goal_detail is null or g.id=goal_detail)),'[]'),
    'history',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'day',e.created_at,'walletId',e.wallet_id,
      'walletName',w.name,'amountIdr',e.amount::text,'effectiveIdr',private.goal_event_amount(e,cutoff)::text,
      'transactionId',e.posting_group) order by e.created_at desc,e.id desc)
      from (select c.* from public.goal_contributions c where c.user_id=actor and c.goal_id=goal_detail and c.created_at<=cutoff
        and (before_at is null or (c.created_at,c.id)<(before_at,before_id)) order by c.created_at desc,c.id desc limit 25) e
        join public.wallets w on w.user_id=actor and w.id=e.wallet_id),'[]'),
    'periods',coalesce((select jsonb_agg(jsonb_build_object('day',month_start::date,'on',(m.bound at time zone zone)::date,
      'netWorthIdr',l.value->>'netWorthIdr','assetsIdr',l.value->>'assetsIdr','liabilitiesIdr',l.value->>'liabilitiesIdr') order by month_start)
      from generate_series(date_trunc('month',as_on::timestamp)-interval '11 months',date_trunc('month',as_on::timestamp),interval '1 month') month_start
      cross join lateral (select least(cutoff,((month_start+interval '1 month') at time zone zone)-interval '1 microsecond') bound) m
      cross join lateral (select private.ledger_totals(actor,m.bound,m.bound) value) l
      where exists(select 1 from public.transactions t where t.user_id=actor and t.effective_at<=m.bound)),'[]'),
    'projection',(select assumptions from public.goal_projection_settings where user_id=actor));
end;
$$;

revoke all on function public.goal_command(text,text,jsonb),public.wealth_snapshot(date,uuid,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.goal_command(text,text,jsonb),public.wealth_snapshot(date,uuid,timestamptz,uuid) to authenticated;
