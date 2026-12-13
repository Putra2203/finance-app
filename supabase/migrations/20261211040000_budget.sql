create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  effective_on date not null,
  cycle_since date,
  cycle text not null check (cycle in ('calendar','payday')),
  payday smallint check (payday between 1 and 31),
  limit_idr bigint not null check (limit_idr > 0),
  rollover boolean not null,
  monthly_threshold smallint not null check (monthly_threshold between 1 and 100),
  category_threshold smallint not null check (category_threshold between 1 and 100),
  daily_threshold smallint not null check (daily_threshold between 1 and 100),
  minimum_cash_idr bigint not null check (minimum_cash_idr >= 0),
  unique(user_id,id),
  unique(user_id,effective_on),
  check (cycle <> 'payday' or payday is not null)
);

create table public.budget_categories (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  budget_id uuid not null,
  category_id uuid not null,
  limit_idr bigint not null check (limit_idr > 0),
  primary key(user_id,budget_id,category_id),
  foreign key(user_id,budget_id) references public.budgets(user_id,id) on delete cascade,
  foreign key(user_id,category_id) references public.categories(user_id,id) on delete cascade
);
create index budget_categories_category on public.budget_categories(user_id,category_id);

create table public.budget_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  amount_idr bigint not null check (amount_idr > 0),
  due_on date not null check (isfinite(due_on)),
  created_on date not null,
  cancelled_on date,
  budget_included boolean not null,
  payment_id uuid,
  payment_group_id uuid,
  payment_linked_at timestamptz,
  foreign key(user_id,payment_id) references public.transactions(user_id,id) deferrable initially deferred,
  unique(user_id,payment_group_id)
);
create index budget_reservations_due on public.budget_reservations(user_id,due_on);

do $$
declare name text;
begin
  foreach name in array array['budgets','budget_categories','budget_reservations'] loop
    execute format('alter table public.%I enable row level security',name);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role',name);
    execute format('create policy owner_read on public.%I for select to authenticated using (user_id = (select auth.uid()) and (select private.is_active_owner()))',name);
  end loop;
end;
$$;

create function public.budget_command(operation text, command_key text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.lock_active_owner();
  current_policy public.budgets;
  previous public.command_keys;
  reservation public.budget_reservations;
  payment public.transactions;
  item jsonb;
  target uuid := (payload->>'id')::uuid;
  saved_budget_id uuid;
  local_day date;
  payday_setting smallint;
  next_cycle text := payload->>'cycle';
  hash bytea;
  result jsonb;
begin
  if command_key is null or command_key !~ '^[a-zA-Z0-9._-]{1,128}$' or jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'invalid_command' using errcode = '22023';
  end if;
  hash := sha256(convert_to(payload::text,'UTF8'));
  select * into previous from public.command_keys k where k.user_id=actor and k.operation='budget.'||budget_command.operation and k.key=command_key;
  if found then
    if previous.request_hash <> hash then raise exception 'idempotency_conflict'; end if;
    return previous.result;
  end if;
  select (statement_timestamp() at time zone timezone)::date, payday into local_day,payday_setting
    from public.financial_settings where user_id=actor;
  select * into current_policy from public.budgets where user_id=actor order by effective_on desc limit 1;

  if operation in ('create','update') then
    if operation='create' and current_policy.id is not null then raise exception 'budget_exists'; end if;
    if operation='update' and (current_policy.id is null or current_policy.id is distinct from target) then raise exception 'budget_changed'; end if;
    if jsonb_typeof(payload->'categories') is distinct from 'array' or jsonb_array_length(payload->'categories') > 40 then
      raise exception 'invalid_categories' using errcode = '22023';
    end if;
    if next_cycle='payday' and payday_setting is null then raise exception 'payday_required'; end if;
    insert into public.budgets(user_id,effective_on,cycle_since,cycle,payday,limit_idr,rollover,
      monthly_threshold,category_threshold,daily_threshold,minimum_cash_idr)
    values(actor,local_day,case when current_policy.id is not null and
      (next_cycle <> current_policy.cycle or (next_cycle='payday' and payday_setting is distinct from current_policy.payday))
      then local_day else current_policy.cycle_since end,
      next_cycle,payday_setting,private.ledger_idr(payload->'limitIdr'),(payload->>'rollover')::boolean,
      (payload->>'monthlyThreshold')::smallint,(payload->>'categoryThreshold')::smallint,
      (payload->>'dailyThreshold')::smallint,private.ledger_idr(payload->'minimumCashIdr',true))
    on conflict(user_id,effective_on) do update set
      cycle=excluded.cycle,cycle_since=excluded.cycle_since,payday=excluded.payday,
      limit_idr=excluded.limit_idr,rollover=excluded.rollover,monthly_threshold=excluded.monthly_threshold,
      category_threshold=excluded.category_threshold,daily_threshold=excluded.daily_threshold,minimum_cash_idr=excluded.minimum_cash_idr
    returning id into saved_budget_id;
    delete from public.budget_categories c where c.user_id=actor and c.budget_id=saved_budget_id;
    for item in select value from jsonb_array_elements(payload->'categories') loop
      if not exists(select 1 from public.categories c where c.user_id=actor and c.id=(item->>'categoryId')::uuid and c.kind='EXPENSE') then
        raise exception 'invalid_category' using errcode='22023';
      end if;
      insert into public.budget_categories values(actor,saved_budget_id,(item->>'categoryId')::uuid,private.ledger_idr(item->'limitIdr'));
    end loop;
    if operation='create' then
      insert into public.categories(user_id,name,kind)
      select actor,seed.name,'EXPENSE' from unnest(array['Makanan dan minuman','Transportasi','Kopi dan camilan','Hiburan',
        'Belanja','Kebutuhan pribadi','Langganan','Tagihan','Kesehatan','Lainnya']) as seed(name)
      where not exists (select 1 from public.categories c where c.user_id=actor and c.kind='EXPENSE' and lower(c.name)=lower(seed.name))
      on conflict do nothing;
    end if;
    result := jsonb_build_object('id',saved_budget_id);
  elsif operation='reserve' then
    if current_policy.id is null or current_policy.id is distinct from target then raise exception 'budget_changed'; end if;
    insert into public.budget_reservations(user_id,name,amount_idr,due_on,created_on,budget_included)
    values(actor,payload->>'name',private.ledger_idr(payload->'amountIdr'),
      (payload->>'dueOn')::date,local_day,(payload->>'budgetIncluded')::boolean)
    returning id into target;
    result := jsonb_build_object('id',target);
  elsif operation='reservation' then
    if current_policy.id is null or current_policy.id is distinct from target then raise exception 'budget_changed'; end if;
    select * into reservation from public.budget_reservations where user_id=actor and id=(payload->>'reservationId')::uuid;
    if not found then raise exception 'not_found' using errcode='P0002'; end if;
    if reservation.cancelled_on is not null then raise exception 'reservation_closed'; end if;
    if reservation.payment_id is not null and exists (
      select 1 from public.transactions original join public.transactions active
        on active.user_id=original.user_id and active.group_id=original.group_id
      where original.user_id=actor and original.id=reservation.payment_id and active.type='EXPENSE'
        and active.reverses_id is null and active.wallet_id=original.wallet_id
        and active.category_id is not distinct from original.category_id and not exists (
          select 1 from public.transactions undo where undo.user_id=actor and undo.reverses_id=active.id)
    ) then raise exception 'payment_already_linked'; end if;
    if payload->>'cancel'='true' then
      update public.budget_reservations set cancelled_on=local_day where id=reservation.id and user_id=actor;
    else
      select * into payment from public.transactions t where t.user_id=actor and t.id=(payload->>'paymentId')::uuid
        and t.type='EXPENSE' and t.reverses_id is null and not exists (
          select 1 from public.transactions undo where undo.user_id=actor and undo.reverses_id=t.id);
      if not found then raise exception 'invalid_payment'; end if;
      if exists(select 1 from public.budget_reservations r where r.user_id=actor and r.payment_group_id=payment.group_id
        and r.id<>reservation.id) then raise exception 'payment_already_linked'; end if;
      update public.budget_reservations set payment_id=payment.id,payment_group_id=payment.group_id,payment_linked_at=statement_timestamp()
        where id=reservation.id and user_id=actor;
    end if;
    result := jsonb_build_object('id',reservation.id);
  else raise exception 'invalid_operation' using errcode='22023';
  end if;

  insert into public.command_keys(user_id,operation,key,request_hash,result)
    values(actor,'budget.'||operation,command_key,hash,result);
  insert into public.audit_logs(user_id,action) values(actor,'budget.'||operation);
  return result;
end;
$$;

create function public.budget_snapshot(requested_on date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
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
  if not private.is_active_owner() then raise exception 'owner_required' using errcode='42501'; end if;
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

revoke all on function public.budget_command(text,text,jsonb), public.budget_snapshot(date) from public, anon, authenticated, service_role;
grant execute on function public.budget_command(text,text,jsonb), public.budget_snapshot(date) to authenticated;
