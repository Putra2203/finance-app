-- Gmail credentials and job state are deliberately outside the Data API schema.
create table private.gmail_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(user_id) on delete cascade,
  generation uuid not null default gen_random_uuid(),
  state text not null default 'disconnected' check (state in ('disconnected','connected','expired','disconnecting')),
  subject text,
  email text,
  credential text,
  token_expires_at timestamptz,
  disconnect_until timestamptz,
  oauth_attempt uuid,
  config jsonb not null default '{"intervalMinutes":5,"matchMinutes":15,"providers":{}}',
  cursor_state jsonb not null default '{}',
  lease uuid,
  lease_until timestamptz,
  due_at timestamptz not null default now(),
  last_open_at timestamptz,
  last_success_at timestamptz,
  failures integer not null default 0,
  check (state <> 'connected' or (credential is not null and subject is not null and email is not null))
);
create index gmail_due on private.gmail_connections (due_at) where state = 'connected';

create table private.gmail_oauth_state (
  user_id uuid primary key references private.gmail_connections(user_id) on delete cascade,
  generation uuid not null,
  digest text not null,
  proof text not null,
  expires_at timestamptz not null
);

create table private.sync_runs (
  id uuid primary key,
  user_id uuid not null references private.gmail_connections(user_id) on delete cascade,
  trigger text not null check (trigger in ('manual','app_open','cron')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  outcome text not null default 'running',
  reason text,
  processed integer not null default 0,
  imported integer not null default 0,
  duplicates integer not null default 0,
  review integer not null default 0,
  parse_failures integer not null default 0
);
create index gmail_run_history on private.sync_runs (user_id, started_at desc);

alter table private.gmail_connections enable row level security;
alter table private.gmail_oauth_state enable row level security;
alter table private.sync_runs enable row level security;

alter table public.transactions drop constraint transactions_origin_check,
  add constraint transactions_origin_check check (origin in ('MANUAL','GMAIL'));

alter table public.transaction_sources
  drop constraint transaction_sources_kind_check,
  drop constraint transaction_sources_user_id_transaction_id_kind_key,
  alter column transaction_id drop not null,
  add column mailbox_subject text,
  add column message_id text,
  add column provider text check (provider in ('BCA','SHOPEEPAY')),
  add column parser_version text,
  add column status text not null default 'posted' check (status in ('review','posted','linked','duplicate','ignored','rejected','retry')),
  add column reason text,
  add column details jsonb not null default '{}',
  add column strong_key text,
  add column fingerprint text,
  add constraint transaction_sources_kind_check check (
    (kind='MANUAL' and transaction_id is not null and message_id is null and mailbox_subject is null and provider is null)
    or (kind='GMAIL' and message_id is not null and mailbox_subject is not null and provider is not null and parser_version is not null)
  ),
  add constraint gmail_adjudicated_link check (status not in ('posted','linked') or transaction_id is not null);
create unique index manual_source_per_posting on public.transaction_sources (user_id,transaction_id) where kind='MANUAL';
create unique index gmail_source_identity on public.transaction_sources (user_id,mailbox_subject,message_id) where kind='GMAIL';
create unique index gmail_strong_identity on public.transaction_sources (user_id,mailbox_subject,provider,strong_key) where strong_key is not null;
create index gmail_source_fingerprint on public.transaction_sources (user_id,fingerprint) where fingerprint is not null;
create index gmail_pending on public.transaction_sources (user_id,created_at desc,id desc) where kind='GMAIL' and status in ('review','retry');
create index gmail_post_sources on public.transaction_sources (user_id,transaction_id) where kind='GMAIL';
create index gmail_transfer_reference on public.transaction_sources (user_id,mailbox_subject,(details->>'transferRef'))
  where kind='GMAIL' and details ? 'transferRef';

create table private.transaction_matches (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  first_id uuid not null,
  second_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, first_id, second_id),
  check (first_id < second_id),
  foreign key (user_id,first_id) references public.transaction_sources(user_id,id) on delete cascade,
  foreign key (user_id,second_id) references public.transaction_sources(user_id,id) on delete cascade
);
alter table private.transaction_matches enable row level security;

-- Resolve against the canonical group so reversals and replacement postings retain provenance.
create function private.gmail_post(actor uuid, source_id uuid, bundle jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare result jsonb; posted uuid; fee_id uuid;
begin
  result := private.execute_ledger_command(actor,'transaction.create',bundle);
  posted := (result->>'id')::uuid;
  fee_id := (result->>'feeId')::uuid;
  update public.transactions set origin='GMAIL' where user_id=actor and id in (posted,fee_id);
  delete from public.transaction_sources where user_id=actor and kind='MANUAL'
    and transaction_id in (posted,fee_id);
  insert into public.command_keys (user_id,operation,key,request_hash,result)
    values (actor,'gmail.post',source_id::text,sha256(convert_to(bundle::text,'UTF8')),result);
  insert into public.audit_logs (user_id,action) values (actor,'gmail.post');
  return posted;
end;
$$;

create function private.gmail_pair(actor uuid, a uuid, b uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from private.transaction_matches m where m.user_id=actor
    and (m.first_id in (a,b) or m.second_id in (a,b))) then
    raise exception 'already_resolved';
  end if;
  insert into private.transaction_matches(user_id,first_id,second_id)
    values (actor,least(a,b),greatest(a,b));
end;
$$;

create function private.gmail_source_view(s public.transaction_sources)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',s.id,'provider',s.provider,'version',s.parser_version,
    'status',s.status,'reason',s.reason,'details',s.details - 'verified' - 'transferRef' - 'bundle',
    'createdAt',s.created_at,'transactionId',s.transaction_id);
$$;

create function private.gmail_run_view(r private.sync_runs)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',r.id,'trigger',r.trigger,'startedAt',r.started_at,'finishedAt',r.finished_at,
    'outcome',r.outcome,'reason',r.reason,'processed',r.processed,'imported',r.imported,
    'duplicates',r.duplicates,'review',r.review,'parseFailures',r.parse_failures);
$$;

create function public.gmail_owner(operation text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.lock_active_owner();
  c private.gmail_connections;
  source public.transaction_sources;
  peer public.transaction_sources;
  candidate public.transactions;
  source_id uuid;
  peer_id uuid;
  target uuid;
  provider text;
  settings jsonb;
  configured_providers jsonb := '{}';
  resolution text := payload->>'action';
  bundle jsonb := payload->'bundle';
begin
  select * into c from private.gmail_connections where user_id=actor;
  case operation
  when 'status' then
    return jsonb_build_object('state',case when c.state='disconnecting' and c.disconnect_until<=clock_timestamp() then 'disconnected' else coalesce(c.state,'disconnected') end,'email',c.email,
      'config',coalesce(c.config,'{"intervalMinutes":5,"matchMinutes":15,"providers":{}}'::jsonb),
      'lastSuccessAt',c.last_success_at,'nextDueAt',case when c.state='connected' then c.due_at end,
      'running',coalesce(c.lease_until>clock_timestamp(),false),'failures',coalesce(c.failures,0),
      'phase',c.cursor_state->>'phase','gapFrom',c.cursor_state->>'gapFrom','tokenExpiresAt',c.token_expires_at,
      'counts',(select jsonb_build_object(
        'imported',count(*) filter (where s.status='posted' and s.id=(select p.id from public.transaction_sources p
          where p.user_id=actor and p.transaction_id=s.transaction_id and p.status='posted' order by p.id limit 1)),
        'duplicates',count(*) filter (where s.status in ('duplicate','linked')),
        'review',count(*) filter (where s.status in ('review','retry')),
        'parseFailures',count(*) filter (where s.reason in ('parser_failure','unsupported_format','invalid_amount','invalid_currency')))
        from public.transaction_sources s where s.user_id=actor and s.kind='GMAIL'));
  when 'runs' then
    return coalesce((select jsonb_agg(private.gmail_run_view(r) order by r.started_at desc)
      from (select * from private.sync_runs where user_id=actor order by started_at desc limit 20) r),'[]');
  when 'review' then
    return coalesce((select jsonb_agg(private.gmail_source_view(s) order by s.created_at desc,s.id desc)
      from (select * from public.transaction_sources t where t.user_id=actor and t.kind='GMAIL'
        and t.status in ('review','retry')
        and ((payload->>'before') is null or (t.created_at,t.id) < ((payload->>'before')::timestamptz,(payload->>'beforeId')::uuid))
        order by t.created_at desc,t.id desc limit 25) s),'[]');
  when 'config' then
    if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text) > 2500
      or (payload->>'intervalMinutes')::integer not between 5 and 1440
      or (payload->>'matchMinutes')::integer not between 1 and 1440
      or payload->>'intervalMinutes' is null or payload->>'matchMinutes' is null
      or jsonb_typeof(payload->'providers') is distinct from 'object'
      or (payload->>'importStart')::date > (now() at time zone 'Asia/Jakarta')::date
      or (payload->>'importStart')::date < date '2004-01-01'
    then raise exception 'invalid_config'; end if;
    for provider,settings in select key,value from jsonb_each(payload->'providers') loop
      if provider not in ('BCA','SHOPEEPAY') or jsonb_typeof(settings->'enabled') is distinct from 'boolean'
        or length(settings->>'sender') > 160
        or (settings->>'sender') !~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$'
        or (settings->>'subject') !~ '^[[:alnum:] .&/_-]{2,80}$'
        or ((settings->>'enabled')::boolean and (settings->>'sender' is null or settings->>'subject' is null))
      then raise exception 'invalid_config'; end if;
      if settings->>'walletId' is not null then
        perform private.ledger_wallet(actor,(settings->>'walletId')::uuid);
      end if;
      configured_providers := jsonb_set(configured_providers,array[provider],jsonb_strip_nulls(jsonb_build_object(
        'enabled',(settings->>'enabled')::boolean,'walletId',(settings->>'walletId')::uuid,
        'sender',lower(settings->>'sender'),'subject',settings->>'subject')));
    end loop;
    payload := jsonb_build_object('providers',configured_providers,'intervalMinutes',(payload->>'intervalMinutes')::integer,
      'matchMinutes',(payload->>'matchMinutes')::integer,'importStart',coalesce(
      (payload->>'importStart')::date,(c.config->>'importStart')::date,(clock_timestamp() at time zone 'Asia/Jakarta')::date));
    insert into private.gmail_connections(user_id,config) values (actor,payload)
      on conflict (user_id) do update set config=excluded.config,
        cursor_state=case when gmail_connections.config->'providers' is distinct from excluded.config->'providers'
          or gmail_connections.config->'importStart' is distinct from excluded.config->'importStart'
          then '{}'::jsonb else gmail_connections.cursor_state end,
        generation=gen_random_uuid(),lease=null,lease_until=null,due_at=clock_timestamp()
      where gmail_connections.state<>'disconnecting' or gmail_connections.disconnect_until<=clock_timestamp();
    if not found then raise exception 'connection_busy'; end if;
    update private.sync_runs set finished_at=clock_timestamp(),outcome='superseded' where user_id=actor and finished_at is null;
    insert into public.audit_logs (user_id,action) values (actor,'gmail.config');
    return '{}'::jsonb;
  when 'resolve' then
    source_id := (payload->>'id')::uuid;
    peer_id := (payload->>'peerId')::uuid;
    select * into source from public.transaction_sources s where s.user_id=actor and s.id=source_id and s.kind='GMAIL' for update;
    if not found then raise exception 'not_found' using errcode='P0002'; end if;
    if source.status not in ('review','retry') then
      if source.status='posted' and resolution='confirm' and exists (
        select 1 from public.command_keys k where k.user_id=actor and k.operation='gmail.post'
          and k.key=source.id::text and k.request_hash=sha256(convert_to(bundle::text,'UTF8'))
      ) then return jsonb_build_object('transactionId',source.transaction_id); end if;
      raise exception 'already_resolved';
    end if;
    if peer_id is not null then
      if resolution not in ('confirm','link') then raise exception 'invalid_match'; end if;
      select * into peer from public.transaction_sources s where s.user_id=actor and s.id=peer_id
        and s.kind='GMAIL' and s.status in ('review','retry') and s.mailbox_subject=source.mailbox_subject
        and s.provider<>source.provider for update;
      if not found then raise exception 'invalid_match'; end if;
      perform private.gmail_pair(actor,source_id,peer_id);
    end if;
    case resolution
    when 'ignore','reject' then
      if payload->>'reason' is null or payload->>'reason' not in ('irrelevant','invalid','already_handled') then
        raise exception 'invalid_reason';
      end if;
      update public.transaction_sources set status=case when resolution='ignore' then 'ignored' else 'rejected' end,
        reason=payload->>'reason',details='{}',fingerprint=null where id=source_id;
    when 'retry' then
      if c.state is distinct from 'connected' or c.subject is distinct from source.mailbox_subject
        or (c.config->'providers'->source.provider->>'enabled') is distinct from 'true' then raise exception 'not_connected'; end if;
      update public.transaction_sources set status='retry' where id=source_id;
      update private.gmail_connections set due_at=clock_timestamp() where user_id=actor;
    when 'link' then
      select * into candidate from public.transactions t where t.user_id=actor and t.id=(payload->>'transactionId')::uuid
        and t.purpose='ORDINARY' and t.reverses_id is null
        and not exists(select 1 from public.transactions u where u.user_id=actor and u.reverses_id=t.id);
      if not found then raise exception 'not_found' using errcode='P0002'; end if;
      if peer_id is not null and candidate.type<>'TRANSFER' then raise exception 'invalid_match'; end if;
      target := candidate.group_id;
      if candidate.type='TRANSFER' then
        if (select count(*) from public.transaction_sources s where s.user_id=actor and s.transaction_id=target
             and s.kind='GMAIL' and s.status in ('posted','linked')) + (case when peer_id is null then 1 else 2 end) > 2 then
          raise exception 'already_resolved';
        end if;
        if peer_id is null then
          select * into peer from public.transaction_sources s where s.user_id=actor and s.transaction_id=target
            and s.kind='GMAIL' and s.status in ('posted','linked') limit 1;
          if found then
            if peer.provider=source.provider or peer.mailbox_subject<>source.mailbox_subject then raise exception 'invalid_match'; end if;
            perform private.gmail_pair(actor,source_id,peer.id);
          end if;
        end if;
      end if;
      update public.transaction_sources set status='linked',transaction_id=target,reason=null where id in (source_id,peer_id);
    when 'confirm' then
      if bundle->'transaction'->>'type' is null or bundle->'transaction'->>'type' not in ('INCOME','EXPENSE','TRANSFER','REFUND','FEE')
        or (peer_id is not null and bundle->'transaction'->>'type'<>'TRANSFER') then raise exception 'invalid_match'; end if;
      target := private.gmail_post(actor,source_id,bundle);
      update public.transaction_sources set status='posted',transaction_id=target,reason=null where id in (source_id,peer_id);
    else raise exception 'invalid_operation';
    end case;
    insert into public.audit_logs (user_id,action) values (actor,'gmail.review.'||resolution);
    return jsonb_build_object('transactionId',target);
  else raise exception 'invalid_operation';
  end case;
end;
$$;
revoke all on function public.gmail_owner(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.gmail_owner(text,jsonb) to authenticated;

create function private.gmail_ingest(c private.gmail_connections, p jsonb)
returns text language plpgsql set search_path = '' as $$
declare
  actor uuid := c.user_id;
  item public.transaction_sources;
  peer public.transaction_sources;
  duplicate public.transaction_sources;
  mapped public.wallets;
  proposed jsonb := p->'details';
  bundle jsonb := proposed->'bundle';
  draft jsonb := bundle->'transaction';
  why text := p->>'reason';
  target uuid;
  related integer;
  effective timestamptz;
  amount bigint;
  matched_category uuid;
  duration interval := make_interval(mins=>(c.config->>'matchMinutes')::integer);
begin
  if (c.config->'providers'->(p->>'provider')->>'enabled') is distinct from 'true' then
    raise exception 'provider_disabled';
  end if;
  select * into item from public.transaction_sources s where s.user_id=actor and s.mailbox_subject=c.subject and s.message_id=p->>'messageId';
  if found and item.status<>'retry' then return 'duplicates'; end if;

  select * into duplicate from public.transaction_sources s where s.user_id=actor and s.mailbox_subject=c.subject
    and s.provider=p->>'provider' and s.strong_key=p->>'strongKey' and (item.id is null or s.id<>item.id);

  if item.id is null then
    insert into public.transaction_sources (user_id,kind,mailbox_subject,message_id,provider,parser_version,status,reason,details,strong_key,fingerprint)
      values (actor,'GMAIL',c.subject,p->>'messageId',p->>'provider',p->>'version','review',why,proposed,
        case when duplicate.id is null then p->>'strongKey' end,p->>'fingerprint')
      returning * into item;
  else
    update public.transaction_sources set status='review',reason=why,details=proposed,
      parser_version=p->>'version',strong_key=case when duplicate.id is null then p->>'strongKey' end,
      fingerprint=p->>'fingerprint' where id=item.id;
  end if;

  if duplicate.id is not null then
    if duplicate.fingerprint is not null and duplicate.fingerprint=p->>'fingerprint' then
      update public.transaction_sources set status='duplicate',transaction_id=duplicate.transaction_id,
        reason='same_provider_reference',details='{}' where id=item.id;
      return 'duplicates';
    end if;
    why := 'provider_reference_conflict';
  end if;

  if why is null and proposed->>'verified'='true' and proposed->>'transferRef' is not null then
    select count(*) into related from public.transaction_sources s where s.user_id=actor and s.id<>item.id
      and s.mailbox_subject=c.subject and s.kind='GMAIL' and s.provider<>item.provider
      and s.details->>'verified'='true' and s.details->>'transferRef'=proposed->>'transferRef'
      and s.details->>'direction'<>proposed->>'direction' and s.details->>'amountIdr'=proposed->>'amountIdr'
      and s.details->>'transfer'='true' and s.details->>'walletId'=c.config->'providers'->s.provider->>'walletId'
      and c.config->'providers'->s.provider->>'enabled'='true' and s.status in ('review','posted','linked')
      and abs(extract(epoch from (s.details->>'effectiveAt')::timestamptz - (proposed->>'effectiveAt')::timestamptz))
        <= extract(epoch from duration);
    if related=1 then
      select * into peer from public.transaction_sources s where s.user_id=actor and s.id<>item.id
        and s.mailbox_subject=c.subject and s.kind='GMAIL' and s.provider<>item.provider
        and s.details->>'verified'='true' and s.details->>'transferRef'=proposed->>'transferRef'
        and s.details->>'direction'<>proposed->>'direction' and s.details->>'amountIdr'=proposed->>'amountIdr'
        and s.details->>'transfer'='true' and s.details->>'walletId'=c.config->'providers'->s.provider->>'walletId'
        and c.config->'providers'->s.provider->>'enabled'='true' and s.status in ('review','posted','linked')
        and abs(extract(epoch from (s.details->>'effectiveAt')::timestamptz - (proposed->>'effectiveAt')::timestamptz))
          <= extract(epoch from duration);
      if peer.reason is not null and peer.reason <> 'unmatched_transfer' then
        why := 'ambiguous_transfer';
      elsif coalesce((peer.details->>'feeIdr')::bigint,0)>0 and peer.details->>'direction'='IN'
        or coalesce((proposed->>'feeIdr')::bigint,0)>0 and proposed->>'direction'='IN'
      then
        why := 'ambiguous_transfer';
      else
        if proposed->>'direction'='OUT' then
          draft := jsonb_build_object('walletId',proposed->>'walletId','toWalletId',peer.details->>'walletId',
            'amountIdr',proposed->>'amountIdr','effectiveAt',proposed->>'effectiveAt');
          bundle := jsonb_build_object('fee',case when (proposed->>'feeIdr')::bigint > 0
            then jsonb_build_object('amountIdr',proposed->>'feeIdr') end);
        else
          draft := jsonb_build_object('walletId',peer.details->>'walletId','toWalletId',proposed->>'walletId',
            'amountIdr',peer.details->>'amountIdr','effectiveAt',peer.details->>'effectiveAt');
          bundle := jsonb_build_object('fee',case when (peer.details->>'feeIdr')::bigint > 0
            then jsonb_build_object('amountIdr',peer.details->>'feeIdr') end);
        end if;
        draft := draft || '{"type":"TRANSFER","description":"Transfer dompet"}'::jsonb;
        bundle := bundle || jsonb_build_object('transaction',draft);
        if draft->>'walletId' is null or draft->>'toWalletId' is null or draft->>'walletId'=draft->>'toWalletId' then
          why := 'wallet_mapping';
        elsif peer.transaction_id is not null then
          if exists (select 1 from public.transactions t where t.user_id=actor and t.group_id=peer.transaction_id
              and t.type='TRANSFER' and t.wallet_id=(draft->>'walletId')::uuid and t.to_wallet_id=(draft->>'toWalletId')::uuid
              and t.amount_idr=(draft->>'amountIdr')::bigint and t.reverses_id is null
              and abs(extract(epoch from t.effective_at - (draft->>'effectiveAt')::timestamptz)) <= extract(epoch from duration)
              and not exists (select 1 from public.transactions u where u.user_id=actor and u.reverses_id=t.id)
              and (bundle->'fee'->>'amountIdr' is null or exists (
                select 1 from public.transactions f where f.user_id=actor and f.group_id=t.group_id
                  and f.fee_for_id is not null and f.reverses_id is null
                  and f.amount_idr=(bundle->'fee'->>'amountIdr')::bigint
                  and not exists (select 1 from public.transactions u where u.user_id=actor and u.reverses_id=f.id)
              )))
            and not exists (select 1 from private.transaction_matches m where m.user_id=actor and peer.id in (m.first_id,m.second_id))
          then
            perform private.gmail_pair(actor,item.id,peer.id);
            update public.transaction_sources set status='linked',transaction_id=peer.transaction_id,reason=null where id=item.id;
            return 'duplicates';
          end if;
          why := 'ambiguous_transfer';
        end if;
      end if;
    else
      why := case when related=0 then 'unmatched_transfer' else 'ambiguous_transfer' end;
    end if;
  elsif why is null and proposed->>'transfer'='true' then
    why := 'unmatched_transfer';
  end if;

  if why is null and proposed->>'verified'='true' and draft is not null then
    effective := (draft->>'effectiveAt')::timestamptz;
    amount := (draft->>'amountIdr')::bigint;
    select * into mapped from public.wallets w where w.user_id=actor and w.id=(draft->>'walletId')::uuid;
    if mapped.id is null or mapped.archived_at is not null or mapped.opened_at is null
      or (draft->>'toWalletId' is not null and not exists (
        select 1 from public.wallets w where w.user_id=actor and w.id=(draft->>'toWalletId')::uuid
          and w.archived_at is null and w.opened_at is not null))
    then why := 'wallet_mapping';
    elsif exists (
      select 1 from public.transactions t where t.user_id=actor and t.wallet_id=mapped.id
        and t.effective_at between effective-duration and effective+duration and t.purpose='ORDINARY'
        and t.amount_idr=amount and t.reverses_id is null
        and (t.type::text=draft->>'type' or (t.type in ('EXPENSE','FEE') and draft->>'type' in ('EXPENSE','FEE')))
        and (draft->>'toWalletId' is null or t.to_wallet_id=(draft->>'toWalletId')::uuid)
        and not exists(select 1 from public.transactions u where u.user_id=actor and u.reverses_id=t.id)
        and (exists (select 1 from public.transaction_sources m where m.user_id=actor
          and m.transaction_id=t.group_id and m.kind='MANUAL') or not exists (
            select 1 from public.transaction_sources g where g.user_id=actor and g.transaction_id=t.group_id and g.kind='GMAIL'
              and g.provider=item.provider and g.strong_key is not null and g.strong_key<>item.strong_key
        ))
    ) then why := 'potential_duplicate';
    elsif item.fingerprint is not null and exists (
      select 1 from public.transaction_sources s where s.user_id=actor and s.id<>item.id
        and s.fingerprint=item.fingerprint and s.status not in ('ignored','rejected','duplicate')
        and (s.strong_key is null or item.strong_key is null or s.strong_key=item.strong_key)
    ) then why := 'potential_duplicate';
    else
      begin
        if proposed->>'categoryName' is not null and draft->>'type' in ('INCOME','EXPENSE','FEE','REFUND') then
          select k.id into matched_category from public.categories k where k.user_id=actor and k.archived_at is null
            and lower(k.name)=lower(proposed->>'categoryName')
            and k.kind=(case when draft->>'type'='INCOME' then 'INCOME' else 'EXPENSE' end)::public.ledger_account_kind;
          if matched_category is not null then
            bundle := jsonb_set(bundle,'{transaction,categoryId}',to_jsonb(matched_category));
          end if;
        end if;
        target := private.gmail_post(actor,item.id,bundle);
        if peer.id is not null then perform private.gmail_pair(actor,item.id,peer.id); end if;
        update public.transaction_sources set status='posted',transaction_id=target,reason=null where id in (item.id,peer.id);
        return 'imported';
      exception
        when sqlstate 'P0001' or sqlstate 'P0002' or check_violation or invalid_parameter_value or numeric_value_out_of_range then
          why := case when sqlerrm='opening_cutoff' then 'opening_cutoff' else 'ledger_validation' end;
      end;
    end if;
  end if;
  why := coalesce(why,'unverified_format');
  update public.transaction_sources set reason=why where id=item.id;
  return case when why in ('parser_failure','unsupported_format','invalid_amount','invalid_currency') then 'parse_failures' else 'review' end;
end;
$$;

create function public.gmail_worker(operation text, owner_id uuid, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid;
  c private.gmail_connections;
  proof text;
  new_lease uuid;
  run_outcome text;
  event_outcome text;
  run_row private.sync_runs;
  now_at timestamptz := clock_timestamp();
  reason_code text := payload->>'reason';
  seconds integer := least(86400,greatest(5,coalesce((payload->>'retrySeconds')::integer,0)));
begin
  if operation='claim' and owner_id is null then
    select g.user_id into owner_id from private.gmail_connections g join public.profiles p on p.user_id=g.user_id
      where p.state='active' and g.state='connected' and g.due_at<=now_at
        and (g.lease_until is null or g.lease_until<=now_at)
        and exists (select 1 from jsonb_each(g.config->'providers') p where p.value->>'enabled'='true')
      order by g.due_at limit 1;
    if owner_id is null then return '{"outcome":"idle"}'; end if;
  end if;
  select user_id into actor from public.profiles where user_id=owner_id and state='active' for update;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;

  if operation='oauth_start' then
    insert into private.gmail_connections(user_id) values (actor) on conflict do nothing;
  end if;
  select * into c from private.gmail_connections where user_id=actor for update;

  if operation='oauth_start' then
    if c.state='disconnecting' and c.disconnect_until>now_at then raise exception 'connection_busy'; end if;
    if exists (select 1 from private.gmail_oauth_state s where s.user_id=actor
      and s.expires_at>now_at+interval '9 minutes 50 seconds') then raise exception 'connection_busy'; end if;
    if c.state='disconnecting' then
      update private.gmail_connections set state='disconnected',disconnect_until=null where user_id=actor;
    end if;
    update private.gmail_connections set oauth_attempt=gen_random_uuid() where user_id=actor;
    insert into private.gmail_oauth_state (user_id,generation,digest,proof,expires_at)
      values (actor,c.generation,payload->>'digest',payload->>'proof',now_at+interval '10 minutes')
      on conflict (user_id) do update set generation=excluded.generation,digest=excluded.digest,
        proof=excluded.proof,expires_at=excluded.expires_at;
    return '{}'::jsonb;
  elsif operation='oauth_take' then
    delete from private.gmail_oauth_state s where s.user_id=actor and s.generation=c.generation
      and s.expires_at>now_at and s.digest=payload->>'digest' returning s.proof into proof;
    if not found or c.state='disconnecting' then raise exception 'invalid_state'; end if;
    return jsonb_build_object('proof',proof,'id',c.id,'generation',c.generation,'state',c.state,'attempt',c.oauth_attempt,
      'subject',c.subject,'credential',c.credential,'tokenExpiresAt',c.token_expires_at);
  elsif operation='oauth_finish' then
    if c.generation is null or c.generation::text is distinct from payload->>'generation' or c.state='disconnecting'
      or c.oauth_attempt is null or c.oauth_attempt::text is distinct from payload->>'attempt'
    then raise exception 'invalid_state'; end if;
    if c.subject is not null and c.subject is distinct from payload->>'subject' then raise exception 'mailbox_changed'; end if;
    update private.gmail_connections set state='connected',generation=gen_random_uuid(),subject=payload->>'subject',
      email=payload->>'email',credential=payload->>'credential',token_expires_at=(payload->>'tokenExpiresAt')::timestamptz,
      due_at=now_at,failures=0,lease=null,lease_until=null,oauth_attempt=null,
      config=jsonb_set(config,'{importStart}',coalesce(config->'importStart',to_jsonb((now_at at time zone 'Asia/Jakarta')::date)))
      where user_id=actor;
    update private.sync_runs set finished_at=now_at,outcome='superseded' where user_id=actor and finished_at is null;
    delete from private.gmail_oauth_state where user_id=actor;
    insert into public.audit_logs (user_id,action) values (actor,'gmail.connect');
    return '{}'::jsonb;
  elsif operation='disconnect_begin' then
    if c.id is null then return '{}'::jsonb; end if;
    if c.state='disconnected' then
      update private.gmail_connections set oauth_attempt=null,generation=gen_random_uuid() where user_id=actor;
      delete from private.gmail_oauth_state where user_id=actor;
      return '{}'::jsonb;
    end if;
    if c.state='disconnecting' and c.disconnect_until>now_at then raise exception 'connection_busy'; end if;
    update private.gmail_connections set state='disconnecting',generation=gen_random_uuid(),
      credential=null,lease=null,lease_until=null,oauth_attempt=null,disconnect_until=now_at+interval '20 seconds',
      email=null,token_expires_at=null,subject=null,cursor_state='{}',last_success_at=null,last_open_at=null,failures=0
      where user_id=actor returning generation into new_lease;
    delete from private.gmail_oauth_state where user_id=actor;
    update private.sync_runs set finished_at=now_at,outcome='superseded' where user_id=actor and finished_at is null;
    insert into public.audit_logs (user_id,action) values (actor,'gmail.disconnect');
    return jsonb_build_object('id',c.id,'generation',new_lease,'credential',c.credential);
  elsif operation='disconnect_finish' then
    update private.gmail_connections set state='disconnected',disconnect_until=null
      where user_id=actor and state='disconnecting' and generation::text=payload->>'generation';
    return '{}'::jsonb;
  elsif operation='claim' then
    if c.state is distinct from 'connected' then return '{"outcome":"not_connected"}'; end if;
    if c.token_expires_at<=now_at then
      update private.gmail_connections set state='expired',lease=null,lease_until=null where user_id=actor;
      update private.sync_runs set finished_at=now_at,outcome='expired',reason='reauthorize' where user_id=actor and finished_at is null;
      return '{"outcome":"expired"}';
    end if;
    if c.lease_until>now_at then return '{"outcome":"active"}'; end if;
    if not exists (select 1 from jsonb_each(c.config->'providers') p where p.value->>'enabled'='true')
      then return '{"outcome":"no_providers"}'; end if;
    if (payload->>'trigger'='cron' and c.due_at>now_at)
      or (payload->>'trigger'='app_open' and (c.due_at>now_at or c.last_open_at>now_at-interval '5 minutes'))
      or (payload->>'trigger'='manual' and exists (select 1 from private.sync_runs r where r.user_id=actor and r.started_at>now_at-interval '15 seconds'))
      or (c.failures>0 and c.due_at>now_at)
    then return jsonb_build_object('outcome','throttled','nextDueAt',greatest(c.due_at,now_at+interval '15 seconds')); end if;
    update private.sync_runs set finished_at=now_at,outcome='interrupted',reason='lease_expired' where user_id=actor and finished_at is null;
    new_lease := gen_random_uuid();
    update private.gmail_connections set lease=new_lease,lease_until=now_at+interval '35 seconds',
      last_open_at=case when payload->>'trigger'='app_open' then now_at else last_open_at end where user_id=actor;
    insert into private.sync_runs(id,user_id,trigger) values (new_lease,actor,payload->>'trigger');
    delete from private.sync_runs where user_id=actor and started_at<now_at-interval '30 days';
    return jsonb_build_object('outcome','claimed','ownerId',actor,'id',c.id,'subject',c.subject,
      'generation',c.generation,'lease',new_lease,'credential',c.credential,'config',c.config,'cursor',c.cursor_state);
  end if;

  if c.state is distinct from 'connected' or c.generation::text is distinct from payload->>'generation'
    or c.lease is null or c.lease::text is distinct from payload->>'lease' or c.lease_until<=now_at
  then raise exception 'stale_lease'; end if;

  case operation
    when 'checkpoint' then
      update private.gmail_connections set cursor_state=payload->'cursor' where user_id=actor;
    when 'rotate' then
      update private.gmail_connections set credential=payload->>'credential',
        token_expires_at=coalesce((payload->>'tokenExpiresAt')::timestamptz,token_expires_at) where user_id=actor;
    when 'retry' then
      return coalesce((select jsonb_agg(jsonb_build_object('messageId',s.message_id,'provider',s.provider)) from (
        select message_id,provider from public.transaction_sources where user_id=actor and kind='GMAIL'
          and mailbox_subject=c.subject and status='retry' order by created_at limit 3
      ) s),'[]');
    when 'retry_failed' then
      update public.transaction_sources set status='review',reason='message_unavailable' where user_id=actor
        and kind='GMAIL' and mailbox_subject=c.subject and message_id=payload->>'messageId' and status='retry';
    when 'ingest' then
      event_outcome := private.gmail_ingest(c,payload->'source');
      update private.sync_runs set processed=processed+1,
        imported=imported+(event_outcome='imported')::integer,duplicates=duplicates+(event_outcome='duplicates')::integer,
        review=review+(event_outcome='review')::integer,parse_failures=parse_failures+(event_outcome='parse_failures')::integer
        where id=c.lease;
      return jsonb_build_object('outcome',event_outcome);
    when 'finish' then
      run_outcome := payload->>'outcome';
      if run_outcome not in ('success','partial','failed','expired') then raise exception 'invalid_outcome'; end if;
      select * into run_row from private.sync_runs where id=c.lease;
      update private.gmail_connections set lease=null,lease_until=null,
        due_at=case when run_outcome='failed' then now_at+make_interval(secs=>greatest(seconds,least(3600,30*(2^least(c.failures,7))::int)))
          when run_outcome='partial' then now_at+interval '30 seconds'
          else greatest(now_at,date_trunc('minute',run_row.started_at)+make_interval(mins=>(c.config->>'intervalMinutes')::integer)) end,
        last_success_at=case when run_outcome='success' then now_at else last_success_at end,
        failures=case when run_outcome='failed' then least(c.failures+1,20) else 0 end,
        state=case when run_outcome='expired' then 'expired' else state end where user_id=actor;
      update private.sync_runs set finished_at=now_at,outcome=run_outcome,reason=reason_code
        where id=c.lease returning * into run_row;
      return private.gmail_run_view(run_row);
    else raise exception 'invalid_operation';
  end case;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.gmail_worker(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.gmail_worker(text,uuid,jsonb) to service_role;

create or replace function private.ledger_transaction_view(t public.transactions)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',t.id,'type',t.type,'purpose',t.purpose,'origin',case when sources.providers is not null and not exists (
      select 1 from public.transaction_sources s where s.user_id=t.user_id and s.transaction_id=t.group_id and s.kind='MANUAL'
    ) then 'GMAIL' else t.origin end,'providers',coalesce(sources.providers,'[]'::jsonb),
    'walletId',t.wallet_id,'walletName',w.name,'toWalletId',t.to_wallet_id,'toWalletName',dest.name,
    'categoryId',t.category_id,'categoryName',c.name,'amountIdr',t.amount_idr::text,
    'effectiveAt',t.effective_at,'recordedAt',t.recorded_at,'description',t.description,'note',t.note,
    'reversesId',t.reverses_id,'replacesId',t.replaces_id,'feeForId',t.fee_for_id,'reversedById',undone.id,
    'replacementId',replacement.id,'activeFeeId',fee.id,'activeFeeAmountIdr',fee.amount_idr::text,
    'canChange',t.reverses_id is null and undone.id is null and t.purpose <> 'OPENING'
      and w.archived_at is null and dest.archived_at is null
      and (t.fee_for_id is null or active_head.id is null))
  from public.wallets w
    left join lateral (
      select jsonb_agg(distinct s.provider) as providers from public.transaction_sources s
      where s.user_id=t.user_id and s.transaction_id=t.group_id and s.kind='GMAIL' and s.status in ('posted','linked')
    ) sources on true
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

