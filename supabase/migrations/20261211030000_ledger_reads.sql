create function private.ledger_wallet_view(w public.wallets, cutoff timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',w.id,'name',w.name,'type',w.type,'protected',w.protected,
    'openedAt',w.opened_at,'archivedAt',w.archived_at,'balanceIdr',private.wallet_balance(w.user_id,w.account_id,w.type,cutoff)::text);
$$;

create function private.ledger_totals(actor uuid, cutoff timestamptz, flow_start timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  with wallet_values as (
    select w.type,w.protected,private.wallet_balance(actor,w.account_id,w.type,cutoff) as balance
    from public.wallets w where w.user_id = actor
  ), balances as (
    select coalesce(sum(balance) filter(where type <> 'LIABILITY'),0) as assets,
      coalesce(sum(balance) filter(where type = 'LIABILITY'),0) as liabilities,
      coalesce(sum(balance) filter(where type not in ('LIABILITY','INVESTMENT') and protected),0) as protected,
      coalesce(sum(balance) filter(where type not in ('LIABILITY','INVESTMENT') and not protected),0) as spendable
    from wallet_values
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

create function private.ledger_transaction_view(t public.transactions)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',t.id,'type',t.type,'purpose',t.purpose,'origin',t.origin,
    'walletId',t.wallet_id,'walletName',w.name,'toWalletId',t.to_wallet_id,'toWalletName',dest.name,
    'categoryId',t.category_id,'categoryName',c.name,'amountIdr',t.amount_idr::text,
    'effectiveAt',t.effective_at,'recordedAt',t.recorded_at,'description',t.description,'note',t.note,
    'reversesId',t.reverses_id,'replacesId',t.replaces_id,'feeForId',t.fee_for_id,'reversedById',undone.id,
    'replacementId',replacement.id,'activeFeeId',fee.id,'activeFeeAmountIdr',fee.amount_idr::text,
    'canChange',t.reverses_id is null and undone.id is null and t.purpose <> 'OPENING'
      and w.archived_at is null and dest.archived_at is null
      and (t.fee_for_id is null or active_head.id is null))
  from public.wallets w
    left join public.wallets dest on dest.user_id = t.user_id and dest.id = t.to_wallet_id
    left join public.categories c on c.user_id = t.user_id and c.id = t.category_id
    left join public.transactions undone on undone.user_id = t.user_id and undone.reverses_id = t.id
    left join public.transactions replacement on replacement.user_id = t.user_id and replacement.replaces_id = t.id
    left join lateral (
      select f.id, f.amount_idr from public.transactions f
      where t.fee_for_id is null and t.reverses_id is null and undone.id is null
        and f.user_id = t.user_id and f.group_id = t.group_id and f.fee_for_id is not null and f.reverses_id is null
        and not exists (select 1 from public.transactions r where r.user_id = f.user_id and r.reverses_id = f.id)
      limit 1
    ) fee on true
    left join lateral (
      select head.id from public.transactions head
      where t.fee_for_id is not null and head.user_id = t.user_id and head.group_id = t.group_id
        and head.fee_for_id is null and head.reverses_id is null
        and not exists (select 1 from public.transactions undo where undo.user_id = head.user_id and undo.reverses_id = head.id)
      limit 1
    ) active_head on true
  where w.user_id = t.user_id and w.id = t.wallet_id;
$$;

create function public.ledger_read(view_name text, parameters jsonb default '{}')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  item uuid := (parameters->>'id')::uuid;
  wallet_filter uuid := (parameters->>'walletId')::uuid;
  cat_filter uuid := (parameters->>'categoryId')::uuid;
  type_filter public.ledger_transaction_type := (parameters->>'type')::public.ledger_transaction_type;
  before_time timestamptz := (parameters->>'cursorAt')::timestamptz;
  before_id uuid := (parameters->>'cursorId')::uuid;
  cutoff timestamptz := coalesce((parameters->>'asOf')::timestamptz,statement_timestamp());
  day_start timestamptz;
  day_end timestamptz;
  tz text;
  term text := lower(left(coalesce(parameters->>'search',''),120));
  oldest boolean := coalesce(parameters->>'sort' = 'old',false);
  page_size integer := least(50,greatest(1,coalesce((parameters->>'limit')::integer,25)));
  result jsonb;
begin
  if not private.is_active_owner() then raise exception 'owner_required' using errcode = '42501'; end if;

  case view_name
    when 'summary' then
      return private.ledger_totals(actor,cutoff,(parameters->>'fromAt')::timestamptz);
    when 'wallets' then
      select jsonb_build_object('wallets',coalesce(jsonb_agg(private.ledger_wallet_view(w,cutoff)
        order by w.archived_at nulls first,w.created_at,w.id),'[]'),
        'totals',private.ledger_totals(actor,cutoff,null),
        'openingConfirmedAt',(select wallet_opening_confirmed_at from public.financial_settings where user_id = actor))
        into result from public.wallets w where w.user_id = actor;
    when 'wallet' then
      select private.ledger_wallet_view(w,cutoff) into result from public.wallets w where w.user_id = actor and w.id = item;
    when 'categories' then
      select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'kind',kind,'archivedAt',archived_at)
        order by archived_at nulls first,name),'[]') into result
        from public.categories where user_id = actor;
    when 'transaction' then
      select private.ledger_transaction_view(t) into result from public.transactions t where t.user_id = actor and t.id = item;
    when 'transactions' then
      select timezone into tz from public.financial_settings where user_id = actor;
      day_start := (parameters->>'from')::date::timestamp at time zone tz;
      day_end := ((parameters->>'to')::date + 1)::timestamp at time zone tz;

      select coalesce(jsonb_agg(private.ledger_transaction_view(page.posting)
        order by case when oldest then page.effective_at end asc, case when oldest then page.id end asc,
          page.effective_at desc,page.id desc),'[]') into result
      from (
        select t as posting,t.effective_at,t.id from public.transactions t
        join public.wallets w on w.user_id = t.user_id and w.id = t.wallet_id
        left join public.wallets dest on dest.user_id = t.user_id and dest.id = t.to_wallet_id
        left join public.categories c on c.user_id = t.user_id and c.id = t.category_id
        where t.user_id = actor
          and (wallet_filter is null or wallet_filter in (t.wallet_id,t.to_wallet_id))
          and (cat_filter is null or t.category_id = cat_filter)
          and (type_filter is null or t.type = type_filter)
          and (day_start is null or t.effective_at >= day_start)
          and (day_end is null or t.effective_at < day_end)
          and (term = '' or strpos(lower(concat_ws(' ',t.description,t.note,w.name,dest.name,c.name,t.amount_idr::text)),term) > 0)
          and (before_time is null or (oldest and (t.effective_at,t.id) > (before_time,before_id))
            or (not oldest and (t.effective_at,t.id) < (before_time,before_id)))
        order by case when oldest then t.effective_at end asc, case when oldest then t.id end asc,t.effective_at desc,t.id desc
        limit page_size + 1
      ) page;
    when 'reconciliations' then
      if not exists(select 1 from public.wallets where user_id = actor and id = item) then raise exception 'not_found' using errcode = 'P0002'; end if;
      select coalesce(jsonb_agg(private.ledger_amount_view(r) order by r.observed_at desc,r.id desc),'[]') into result
        from (select * from public.wallet_reconciliations where user_id = actor and wallet_id = item order by observed_at desc,id desc limit 50) r;
    else
      raise exception 'invalid_view' using errcode = '22023';
  end case;
  if result is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  return result;
end;
$$;

revoke all on function public.ledger_read(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ledger_read(text,jsonb) to authenticated;
