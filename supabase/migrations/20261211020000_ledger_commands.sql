create function private.ledger_idr(raw jsonb, allow_zero boolean default false)
returns bigint language plpgsql immutable set search_path = '' as $$
declare value bigint;
begin
  if jsonb_typeof(raw) is distinct from 'string' or (raw #>> '{}') !~ '^(0|-?[1-9][0-9]{0,18})$' then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  value := (raw #>> '{}')::bigint;
  if value = -9223372036854775808 or (value = 0 and not allow_zero) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  return value;
end;
$$;

create function private.ledger_instant(raw text)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare value timestamptz;
begin
  if raw is null or raw !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$' then
    raise exception 'invalid_instant' using errcode = '22023';
  end if;
  value := raw::timestamptz;
  if value > statement_timestamp() then raise exception 'future_instant' using errcode = '22023'; end if;
  return value;
end;
$$;

create function private.wallet_balance(actor uuid, wallet_account uuid, wallet_type public.wallet_type, through_at timestamptz)
returns numeric language sql stable set search_path = '' as $$
  select coalesce(sum(e.amount_idr), 0) * case when wallet_type = 'LIABILITY' then -1 else 1 end
  from public.ledger_entries e join public.transactions t on t.user_id = e.user_id and t.id = e.transaction_id
  where e.user_id = actor and e.account_id = wallet_account and t.effective_at <= through_at;
$$;

create function private.ledger_wallet(actor uuid, wallet uuid)
returns public.wallets language plpgsql set search_path = '' as $$
declare result public.wallets%rowtype;
begin
  select * into result from public.wallets where user_id = actor and id = wallet for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if result.archived_at is not null then raise exception 'wallet_archived'; end if;
  return result;
end;
$$;

create function private.ledger_post(actor uuid, draft jsonb, purpose text default 'ORDINARY',
  posting_group uuid default null, replaces uuid default null, fee_for uuid default null)
returns uuid language plpgsql set search_path = '' as $$
declare
  posting public.transactions%rowtype;
  source public.wallets%rowtype;
  destination public.wallets%rowtype;
  category uuid := (draft->>'categoryId')::uuid;
  effective timestamptz := private.ledger_instant(draft->>'effectiveAt');
  system_roles public.ledger_account_kind[] := array['EQUITY','EXPENSE','INCOME']::public.ledger_account_kind[];
  ids uuid[] := array[(draft->>'walletId')::uuid, (draft->>'toWalletId')::uuid];
begin
  if ids[1] is null then raise exception 'invalid_wallet' using errcode = '22023'; end if;
  perform id from public.wallets where user_id = actor and id = any(ids) order by id for update;
  source := private.ledger_wallet(actor, ids[1]);
  if ids[2] is not null then destination := private.ledger_wallet(actor, ids[2]); end if;
  if purpose <> 'OPENING' and (effective <= source.opened_at or effective <= destination.opened_at) then
    raise exception 'opening_cutoff';
  end if;
  if category is not null and not exists (
    select 1 from public.categories c where c.user_id = actor and c.id = category
      and (c.archived_at is null or exists (
        select 1 from public.transactions prior where prior.user_id = actor and prior.id = replaces and prior.category_id = c.id
      ))
  ) then raise exception 'invalid_category' using errcode = '22023'; end if;

  insert into public.ledger_accounts (user_id, kind, system_role)
    select actor, role, role from unnest(system_roles) role
    on conflict (user_id, system_role) do nothing;

  posting.id := gen_random_uuid();
  insert into public.transactions (id, user_id, group_id, type, purpose, wallet_id, to_wallet_id, category_id,
    amount_idr, effective_at, description, note, replaces_id, fee_for_id)
  values (posting.id, actor, coalesce(posting_group, posting.id), (draft->>'type')::public.ledger_transaction_type,
    purpose, ids[1], ids[2], category, private.ledger_idr(draft->'amountIdr'), effective, coalesce(draft->>'description',''), coalesce(draft->>'note',''),
    replaces, fee_for)
  returning * into posting;

  insert into public.ledger_entries (user_id, transaction_id, account_id, amount_idr)
    select actor, posting.id, tpl.account_id, tpl.amount_idr from private.ledger_template(posting) tpl;
  insert into public.transaction_sources (user_id, transaction_id, kind) values (actor, posting.id, 'MANUAL');
  return posting.id;
end;
$$;

create function private.reverse_ledger_post(original public.transactions)
returns uuid language plpgsql set search_path = '' as $$
declare reversal uuid;
begin
  if original.purpose = 'OPENING' then raise exception 'opening_immutable'; end if;
  if original.reverses_id is not null or exists (
    select 1 from public.transactions where user_id = original.user_id and reverses_id = original.id
  ) then raise exception 'already_reversed'; end if;
  perform id from public.wallets where user_id = original.user_id
    and id in (original.wallet_id, original.to_wallet_id) order by id for update;
  perform private.ledger_wallet(original.user_id, original.wallet_id);
  if original.to_wallet_id is not null then perform private.ledger_wallet(original.user_id, original.to_wallet_id); end if;

  insert into public.transactions (user_id, group_id, type, purpose, wallet_id, to_wallet_id, category_id,
    amount_idr, effective_at, description, reverses_id, fee_for_id)
  values (original.user_id, original.group_id, original.type, original.purpose, original.wallet_id,
    original.to_wallet_id, original.category_id, original.amount_idr, original.effective_at, original.description, original.id, original.fee_for_id)
  returning id into reversal;
  insert into public.ledger_entries (user_id, transaction_id, account_id, amount_idr)
    select original.user_id, reversal, account_id, -amount_idr
    from public.ledger_entries where user_id = original.user_id and transaction_id = original.id;
  insert into public.transaction_sources (user_id, transaction_id, kind) values (original.user_id, reversal, 'MANUAL');
  return reversal;
end;
$$;

create function private.create_ledger_wallet(actor uuid, draft jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  id uuid;
  account uuid;
  kind public.wallet_type := (draft->>'type')::public.wallet_type;
  opening jsonb := draft->'opening';
  amount bigint;
  observed_text text;
  observed timestamptz;
begin
  if opening is not null and opening <> 'null'::jsonb then
    amount := private.ledger_idr(opening->'amountIdr', true);
    observed_text := opening->>'observedAt';
    observed := private.ledger_instant(observed_text);
  end if;
  insert into public.ledger_accounts (user_id, kind)
    values (actor, (case when kind = 'LIABILITY' then 'LIABILITY' else 'ASSET' end)::public.ledger_account_kind)
    returning ledger_accounts.id into account;
  insert into public.wallets (user_id, account_id, name, type, protected, opened_at)
    values (actor, account, btrim(draft->>'name'), kind, coalesce((draft->>'protected')::boolean,false), observed)
    returning wallets.id into id;
  if amount <> 0 then
    perform private.ledger_post(actor, jsonb_build_object('walletId',id,'type','ADJUSTMENT','amountIdr',amount::text,
      'effectiveAt',observed_text,'description','Saldo awal'), 'OPENING');
  end if;
  return id;
end;
$$;

create function private.ledger_amount_view(r public.wallet_reconciliations)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',r.id,'observedAt',r.observed_at,'observedIdr',r.observed_idr::text,
    'expectedIdr',r.expected_idr::text,'discrepancyIdr',(r.observed_idr-r.expected_idr)::text,'adjustmentId',r.adjustment_id);
$$;

create function private.execute_ledger_command(actor uuid, operation text, p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  target uuid := (p->>'id')::uuid;
  w public.wallets%rowtype;
  rec public.wallet_reconciliations%rowtype;
  previous public.transactions%rowtype;
  old_fee public.transactions%rowtype;
  posted uuid;
  reversed uuid;
  posted_fee uuid;
  reversed_fee uuid;
  amounts numeric;
  observed timestamptz;
  group_id uuid;
  draft jsonb := p->'transaction';
  fee jsonb := p->'fee';
  disposition text := p->>'feeDisposition';
  draft_wallet jsonb;
  wallet_ids jsonb := '[]';
begin
  case operation
    when 'wallet.create' then
      return jsonb_build_object('id',private.create_ledger_wallet(actor,p));
    when 'wallet.update' then
      w := private.ledger_wallet(actor,target);
      update public.wallets set name = coalesce(btrim(p->>'name'),name),
        protected = coalesce((p->>'protected')::boolean,protected) where user_id = actor and id = target;
      return jsonb_build_object('id',target);
    when 'wallet.archive' then
      w := private.ledger_wallet(actor,target);
      if private.wallet_balance(actor,w.account_id,w.type,'infinity') <> 0 then raise exception 'wallet_has_balance'; end if;
      update public.wallets set archived_at = clock_timestamp() where user_id = actor and id = target;
      return jsonb_build_object('id',target);
    when 'wallet.openings' then
      if exists (select 1 from public.financial_settings where user_id = actor and wallet_opening_confirmed_at is not null) then
        raise exception 'openings_confirmed';
      end if;
      if jsonb_typeof(p->'openingWallets') is distinct from 'array' or jsonb_array_length(p->'openingWallets') not between 1 and 3 then
        raise exception 'invalid_openings' using errcode = '22023';
      end if;
      for draft_wallet in select value from jsonb_array_elements(p->'openingWallets') loop
        if jsonb_typeof(draft_wallet->'opening') is distinct from 'object' then
          raise exception 'invalid_openings' using errcode = '22023';
        end if;
        wallet_ids := wallet_ids || jsonb_build_array(private.create_ledger_wallet(actor,draft_wallet));
      end loop;
      update public.financial_settings set wallet_opening_confirmed_at = clock_timestamp() where user_id = actor;
      return jsonb_build_object('walletIds',wallet_ids);
    when 'category.create' then
      insert into public.categories (user_id,name,kind) values (actor,btrim(p->>'name'),(p->>'kind')::public.ledger_account_kind)
        returning id into target;
      return jsonb_build_object('id',target);
    when 'category.update' then
      update public.categories set name = coalesce(btrim(p->>'name'),name),
        archived_at = case when p->>'archive' = 'true' then coalesce(archived_at,clock_timestamp()) else archived_at end
        where user_id = actor and id = target;
      if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
      return jsonb_build_object('id',target);
    when 'reconciliation.compare' then
      w := private.ledger_wallet(actor,target);
      observed := private.ledger_instant(p->>'observedAt');
      if observed <= w.opened_at then raise exception 'opening_cutoff'; end if;
      insert into public.wallet_reconciliations (user_id,wallet_id,observed_at,observed_idr,expected_idr)
        values (actor,target,observed,private.ledger_idr(p->'observedIdr',true),private.wallet_balance(actor,w.account_id,w.type,observed))
        returning * into rec;
      return private.ledger_amount_view(rec);
    when 'reconciliation.adjust' then
      w := private.ledger_wallet(actor,target);
      select * into rec from public.wallet_reconciliations where user_id = actor and wallet_id = target and id = (p->>'observationId')::uuid for update;
      if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
      if rec.adjustment_id is not null then return private.ledger_amount_view(rec); end if;
      amounts := private.wallet_balance(actor,w.account_id,w.type,rec.observed_at);
      if amounts <> rec.expected_idr then raise exception 'stale_reconciliation'; end if;
      if amounts = rec.observed_idr then raise exception 'no_discrepancy'; end if;
      posted := private.ledger_post(actor,jsonb_build_object('walletId',target,'type','ADJUSTMENT',
        'amountIdr',(rec.observed_idr-amounts)::text,'effectiveAt',to_char(rec.observed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'description','Rekonsiliasi dompet'),'RECONCILIATION');
      update public.wallet_reconciliations set adjustment_id = posted where user_id = actor and id = rec.id returning * into rec;
      return private.ledger_amount_view(rec);
    when 'transaction.create', 'transaction.correct', 'transaction.reverse' then
      if operation <> 'transaction.create' then
        select * into previous from public.transactions where user_id = actor and id = target for update;
        if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
        if previous.fee_for_id is not null and exists (
          select 1 from public.transactions head where head.user_id = actor and head.group_id = previous.group_id
            and head.fee_for_id is null and head.reverses_id is null
            and not exists (select 1 from public.transactions undo where undo.user_id = actor and undo.reverses_id = head.id)
        ) then raise exception 'edit_parent_fee'; end if;
        group_id := previous.group_id;
        if previous.fee_for_id is null then
          select f.* into old_fee from public.transactions f where f.user_id = actor and f.group_id = previous.group_id
            and f.fee_for_id is not null and f.reverses_id is null
            and not exists (select 1 from public.transactions undo where undo.user_id = actor and undo.reverses_id = f.id);
        end if;
        if old_fee.id is not null then
          if disposition is null or disposition not in ('retain','reverse','replace') or
             ((disposition = 'replace') <> (fee is not null and fee <> 'null'::jsonb)) or
             (operation = 'transaction.reverse' and disposition = 'replace') then raise exception 'fee_disposition'; end if;
        elsif disposition is not null then
          raise exception 'fee_disposition';
        end if;
        reversed := private.reverse_ledger_post(previous);
        if disposition in ('reverse','replace') then reversed_fee := private.reverse_ledger_post(old_fee); end if;
      end if;
      if operation <> 'transaction.reverse' then
        posted := private.ledger_post(actor,draft,'ORDINARY',group_id,previous.id);
        if fee is not null and fee <> 'null'::jsonb then
          if draft->>'type' <> 'TRANSFER' then raise exception 'fee_requires_transfer' using errcode = '22023'; end if;
          posted_fee := private.ledger_post(actor,
            jsonb_build_object('walletId',draft->>'walletId','type','FEE','effectiveAt',draft->>'effectiveAt',
              'amountIdr',fee->'amountIdr','categoryId',fee->>'categoryId','description','Biaya transfer','note',coalesce(fee->>'note','')),
            'ORDINARY',coalesce(group_id,posted),null,posted);
        end if;
      elsif fee is not null and fee <> 'null'::jsonb then
        raise exception 'fee_disposition';
      end if;
      return jsonb_build_object('originalId',previous.id,'id',posted,'reversalId',reversed,
        'feeId',case when disposition = 'retain' then old_fee.id else posted_fee end,'feeReversalId',reversed_fee);
    else
      raise exception 'invalid_operation' using errcode = '22023';
  end case;
end;
$$;

create function public.ledger_command(operation text, command_key text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  -- Serializing commands under the M0 owner lock keeps cutoff, archive and idempotency checks atomic.
  actor uuid := private.lock_active_owner();
  previous public.command_keys%rowtype;
  fingerprint bytea;
  result jsonb;
begin
  if command_key is null or command_key !~ '^[a-zA-Z0-9._-]{1,128}$' or jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'invalid_command' using errcode = '22023';
  end if;
  fingerprint := sha256(convert_to(payload::text,'UTF8'));
  select * into previous from public.command_keys k where k.user_id = actor and k.operation = ledger_command.operation and k.key = command_key;
  if found then
    if previous.request_hash <> fingerprint then raise exception 'idempotency_conflict'; end if;
    return previous.result;
  end if;
  result := private.execute_ledger_command(actor,operation,payload);
  insert into public.command_keys (user_id,operation,key,request_hash,result)
    values (actor,operation,command_key,fingerprint,result);
  insert into public.audit_logs (user_id,action) values (actor,'ledger.' || operation);
  return result;
end;
$$;

revoke all on function public.ledger_command(text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ledger_command(text,text,jsonb) to authenticated;
